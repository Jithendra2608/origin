const prisma = require("./prisma");

async function logAudit({
    userId,
    action,
    entityType = null,
    entityId = null,
    metadata = null
}) {
    if (!userId || !action) return;
    try {
        await prisma.auditLog.create({
            data: {
                userId,
                action,
                entityType,
                entityId: entityId ? String(entityId) : null,
                metadata
            }
        });
    } catch (error) {
        console.error("AuditLog write failed:", error.message);
    }
}

module.exports = logAudit;
