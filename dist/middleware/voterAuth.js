import "dotenv/config";
const ADMIN_SECRET = process.env.ADMIN_SECRET ?? "";
export default function adminAuth(req, res, next) {
    const header = req.headers["x-admin-secret"];
    if (!ADMIN_SECRET) {
        // If admin secret not configured, deny by default
        return res.status(403).json({ error: "Admin endpoint disabled (no ADMIN_SECRET configured)" });
    }
    if (!header || header !== ADMIN_SECRET) {
        return res.status(401).json({ error: "Unauthorized (invalid admin secret)" });
    }
    next();
}
