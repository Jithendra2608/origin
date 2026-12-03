const express = require("express");
const prisma = require("../services/prisma");
const logAudit = require("../services/auditLogger");

const router = express.Router();

// GET: List accounts (optionally filtered by userId)
router.get("/", async (req, res) => {
    try {
        const { userId } = req.query;
        const accounts = await prisma.account.findMany({
            where: userId ? { userId: String(userId) } : undefined,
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
        });

        return res.status(200).json({ accounts });
    } catch (error) {
        console.error("List accounts error:", error);
        return res.status(500).json({
            error: "Failed to list accounts"
        });
    }
});

// POST: Create a new account (auto-creates demo user if userId not provided)
router.post("/", async (req, res) => {
    try {
        const {
            userId,
            bankName,
            accountType = "Savings",
            accountNumberLast4 = null,
            currency = "INR"
        } = req.body;

        if (!bankName || !String(bankName).trim()) {
            return res.status(400).json({
                error: "bankName is required"
            });
        }

        let resolvedUserId = userId;
        if (!resolvedUserId) {
            const demoUser = await prisma.user.upsert({
                where: { email: "demo@orgin.local" },
                update: {},
                create: {
                    name: "Demo User",
                    email: "demo@orgin.local",
                    passwordHash: "demo"
                }
            });
            resolvedUserId = demoUser.id;
        }

        const cleanBankName = String(bankName).trim();
        const cleanAccountType = accountType ? String(accountType).trim() : "Savings";

        const duplicate = await prisma.account.findFirst({
            where: {
                userId: resolvedUserId,
                bankName: { equals: cleanBankName, mode: "insensitive" },
                accountType: { equals: cleanAccountType, mode: "insensitive" }
            }
        });

        if (duplicate) {
            return res.status(409).json({
                error: `You already have a ${cleanAccountType} account for ${cleanBankName}.`
            });
        }

        const account = await prisma.account.create({
            data: {
                userId: resolvedUserId,
                bankName: cleanBankName,
                accountType: cleanAccountType,
                accountNumberLast4: accountNumberLast4
                    ? String(accountNumberLast4).trim().slice(-4)
                    : null,
                currency: currency || "INR"
            },
            select: {
                id: true,
                userId: true,
                bankName: true,
                accountType: true,
                accountNumberLast4: true,
                currency: true,
                createdAt: true
            }
        });

        await logAudit({
            userId: resolvedUserId,
            action: "CREATE_ACCOUNT",
            entityType: "Account",
            entityId: account.id,
            metadata: { bankName: account.bankName, accountType: account.accountType }
        });

        return res.status(201).json({
            message: "Account created successfully",
            account
        });
    } catch (error) {
        console.error("Create account error:", error);
        return res.status(500).json({
            error: error.message || "Failed to create account"
        });
    }
});

module.exports = router;
