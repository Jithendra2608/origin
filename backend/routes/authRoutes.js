const crypto = require("crypto");
const express = require("express");
const prisma = require("../services/prisma");
const logAudit = require("../services/auditLogger");

const router = express.Router();

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString("hex");
    const derived = crypto.scryptSync(password, salt, 64).toString("hex");
    return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
    if (!storedHash || !storedHash.includes(":")) {
        return storedHash === password;
    }
    const [salt, keyHex] = storedHash.split(":");
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, "hex");
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
}

// POST: Register a new user + default Savings/Business account
router.post("/register", async (req, res) => {
    try {
        const {
            username,
            name,
            email,
            password,
            bankName = "Primary Bank",
            accountType = "Savings"
        } = req.body;

        const rawUsername = (username || name || email || "").trim();
        if (!rawUsername || !password) {
            return res.status(400).json({
                error: "Username and password are required"
            });
        }

        const normalizedUsername = rawUsername.toLowerCase();
        const existing = await prisma.user.findUnique({
            where: { email: normalizedUsername }
        });

        if (existing) {
            return res.status(409).json({
                error: "This username is already taken. Please sign in or choose another."
            });
        }

        const user = await prisma.user.create({
            data: {
                name: rawUsername,
                email: normalizedUsername,
                passwordHash: hashPassword(String(password)),
                accounts: {
                    create: {
                        bankName: String(bankName).trim() || "Primary Bank",
                        accountType: String(accountType).trim() || "Savings",
                        currency: "INR"
                    }
                }
            },
            select: {
                id: true,
                name: true,
                email: true,
                accounts: {
                    select: {
                        id: true,
                        userId: true,
                        bankName: true,
                        accountType: true,
                        accountNumberLast4: true,
                        currency: true,
                        createdAt: true
                    }
                }
            }
        });

        await logAudit({
            userId: user.id,
            action: "USER_REGISTER",
            entityType: "User",
            entityId: user.id,
            metadata: { username: user.email, bankName: user.accounts[0]?.bankName }
        });

        return res.status(201).json({
            message: "Account registered successfully",
            user: {
                id: user.id,
                name: user.name,
                username: user.email,
                bankName: user.accounts[0]?.bankName || "Primary Bank"
            },
            accounts: user.accounts
        });
    } catch (error) {
        console.error("Register error:", error);
        return res.status(500).json({
            error: error.message || "Failed to register user"
        });
    }
});

// POST: Login with username and password
router.post("/login", async (req, res) => {
    try {
        const { username, email, password } = req.body;
        const rawUsername = (username || email || "").trim();

        if (!rawUsername || !password) {
            return res.status(400).json({
                error: "Username and password are required"
            });
        }

        const normalizedUsername = rawUsername.toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: normalizedUsername },
            include: {
                accounts: {
                    orderBy: { createdAt: "desc" },
                    select: {
                        id: true,
                        userId: true,
                        bankName: true,
                        accountType: true,
                        accountNumberLast4: true,
                        currency: true,
                        createdAt: true
                    }
                }
            }
        });

        if (!user || !verifyPassword(String(password), user.passwordHash)) {
            return res.status(401).json({
                error: "Invalid username or password"
            });
        }

        await logAudit({
            userId: user.id,
            action: "USER_LOGIN",
            entityType: "User",
            entityId: user.id
        });

        return res.status(200).json({
            message: "Signed in successfully",
            user: {
                id: user.id,
                name: user.name,
                username: user.email,
                bankName: user.accounts[0]?.bankName || "Primary Bank"
            },
            accounts: user.accounts
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            error: error.message || "Failed to sign in"
        });
    }
});

module.exports = router;
