const prisma = require("./prisma");

const CATEGORY_RULES = {
    Food: ["swiggy", "zomato", "restaurant", "food", "cafe", "dining"],
    Shopping: ["amazon", "flipkart", "myntra", "shopping", "mall", "store"],
    Transportation: ["uber", "ola", "rapido", "petrol", "fuel", "metro", "irctc"],
    Subscriptions: ["netflix", "spotify", "prime video", "hotstar", "youtube", "icloud"],
    Entertainment: ["movie", "cinema", "bookmyshow", "pvr", "inox"],
    Utilities: ["electricity", "water bill", "broadband", "recharge", "wifi", "jio", "airtel"],
    Education: ["college", "course", "udemy", "books", "tuition"]
};

function categorizeText(text = "") {
    const lower = String(text).toLowerCase();
    for (const [category, keywords] of Object.entries(CATEGORY_RULES)) {
        if (keywords.some((kw) => lower.includes(kw))) {
            return category;
        }
    }
    return "Other";
}

async function ensureCategory(userId, name) {
    if (!userId || !name) return null;
    const cleanName = String(name).trim();
    const existing = await prisma.category.findFirst({
        where: { userId, name: cleanName }
    });
    if (existing) return existing;

    return prisma.category.create({
        data: { userId, name: cleanName }
    });
}

module.exports = {
    categorizeText,
    ensureCategory
};
