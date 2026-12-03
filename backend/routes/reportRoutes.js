const express = require("express");
const prisma = require("../services/prisma");
const logAudit = require("../services/auditLogger");

const router = express.Router();

// GET: List investigation reports for a user
router.get("/", async (req, res) => {
    try {
        const { userId } = req.query;
        if (!userId) {
            return res.status(400).json({ error: "userId is required" });
        }

        const reports = await prisma.investigationReport.findMany({
            where: { userId: String(userId) },
            orderBy: { createdAt: "desc" },
            take: 10
        });

        return res.status(200).json({ reports });
    } catch (error) {
        console.error("Get reports error:", error);
        return res.status(500).json({ error: "Failed to fetch reports" });
    }
});

// POST: Save an investigation report
router.post("/", async (req, res) => {
    try {
        const { userId, title = "AI Investigation Report", reportData } = req.body;
        if (!userId || !reportData) {
            return res.status(400).json({
                error: "userId and reportData are required"
            });
        }

        const report = await prisma.investigationReport.create({
            data: {
                userId: String(userId),
                title: String(title),
                reportData
            }
        });

        await logAudit({
            userId: String(userId),
            action: "SAVE_INVESTIGATION_REPORT",
            entityType: "InvestigationReport",
            entityId: report.id,
            metadata: { title: report.title }
        });

        return res.status(201).json({ report });
    } catch (error) {
        console.error("Save report error:", error);
        return res.status(500).json({ error: "Failed to save report" });
    }
});

// PATCH: Update finding review status inside reportData
router.patch("/:reportId/status", async (req, res) => {
    try {
        const { reportId } = req.params;
        const { transactionId, status } = req.body;
        if (!transactionId || !["Pending", "Reviewed", "Dismissed"].includes(status)) {
            return res.status(400).json({
                error: "transactionId and valid status (Pending/Reviewed/Dismissed) are required"
            });
        }

        const existing = await prisma.investigationReport.findUnique({
            where: { id: reportId }
        });
        if (!existing) {
            return res.status(404).json({ error: "Report not found" });
        }

        const data = typeof existing.reportData === "object" && existing.reportData
            ? { ...existing.reportData }
            : {};
        data.statuses = { ...(data.statuses || {}), [transactionId]: status };

        const updated = await prisma.investigationReport.update({
            where: { id: reportId },
            data: { reportData: data }
        });

        await logAudit({
            userId: existing.userId,
            action: "UPDATE_INVESTIGATION_STATUS",
            entityType: "InvestigationReport",
            entityId: reportId,
            metadata: { transactionId, status }
        });

        return res.status(200).json({ report: updated });
    } catch (error) {
        console.error("Update report status error:", error);
        return res.status(500).json({ error: "Failed to update report status" });
    }
});

module.exports = router;
