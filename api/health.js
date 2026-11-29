export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.6-flash";
  return res.status(200).json({
    ok: true,
    model,
    time: new Date().toISOString()
  });
}
