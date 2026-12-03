const express = require("express");
const prisma = require("../services/prisma");
const { ensureCategory } = require("../services/categorizer");
const logAudit = require("../services/auditLogger");

const router = express.Router();

const DEFAULT_BUDGETS = {
    Food: 15000,
    Shopping: 10000,
    Subscriptions: 2000,
    Transportation: 9000,
    Entertainment: 7000,
    Utilities: 8000
};

async function seedDefaultBudgets(userId) {
    const now = new Date();
    const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

    const created = [];
    for (const [name, amount] of Object.entries(DEFAULT_BUDGETS)) {
        const category = await ensureCategory(userId, name);
        const budget = await prisma.budget.create({
            data: {
                userId,
                categoryId: category.id,
                amount: String(amount),
                period: "monthly",
                startDate,
                endDate
            },
            include: { category: { select: { id: true, name: true } } }
        });
        created.push(budget);
    }
    return created;
}

// GET: List user budgets (auto-seeds defaults on first fetch)
router.get("/", async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId) {
            return res.status(400).json({ error: "userId is required" });
        }

        let budgets = await prisma.budget.findMany({
            where: { userId: String(userId) },
            include: { category: { select: { id: true, name: true } } }
        });

        if (budgets.length === 0) {
            budgets = await seedDefaultBudgets(String(userId));
        }

        const limits = {};
        budgets.forEach((b) => {
            if (b.category?.name) {
                limits[b.category.name] = Number(b.amount);
            }
        });

        return res.status(200).json({ budgets, limits });
    } catch (error) {
        console.error("Get budgets error:", error);
        return res.status(500).json({ error: "Failed to fetch budgets" });
    }
});

// PUT: Create or update a category budget
router.put("/", async (req, res) => {
    try {
        const { userId, categoryName, amount } = req.body;
        if (!userId || !categoryName || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return res.status(400).json({
                error: "userId, categoryName, and positive amount are required"
            });
        }

        const category = await ensureCategory(String(userId), String(categoryName).trim());
        const existing = await prisma.budget.findFirst({
            where: { userId: String(userId), categoryId: category.id }
        });

        const now = new Date();
        const startDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
        const endDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0));

        const budget = existing
            ? await prisma.budget.update({
                  where: { id: existing.id },
                  data: { amount: String(Math.round(Number(amount))) },
                  include: { category: { select: { id: true, name: true } } }
              })
            : await prisma.budget.create({
                  data: {
                      userId: String(userId),
                      categoryId: category.id,
                      amount: String(Math.round(Number(amount))),
                      period: "monthly",
                      startDate,
                      endDate
                  },
                  include: { category: { select: { id: true, name: true } } }
              });

        await logAudit({
            userId: String(userId),
            action: "UPDATE_BUDGET",
            entityType: "Budget",
            entityId: budget.id,
            metadata: { category: category.name, amount: Number(budget.amount) }
        });

        return res.status(200).json({ budget });
    } catch (error) {
        console.error("Update budget error:", error);
        return res.status(500).json({ error: "Failed to update budget" });
    }
});

// POST: Reset user budgets to defaults
router.post("/reset", async (req, res) => {
    try {
        const { userId } = req.body;
        if (!userId) {
            return res.status(400).json({ error: "userId is required" });
        }

        await prisma.budget.deleteMany({ where: { userId: String(userId) } });
        const budgets = await seedDefaultBudgets(String(userId));
        const limits = {};
        budgets.forEach((b) => {
            if (b.category?.name) limits[b.category.name] = Number(b.amount);
        });

        await logAudit({
            userId: String(userId),
            action: "RESET_BUDGETS",
            entityType: "Budget"
        });

        return res.status(200).json({ budgets, limits });
    } catch (error) {
        console.error("Reset budgets error:", error);
        return res.status(500).json({ error: "Failed to reset budgets" });
    }
});

module.exports = router;
