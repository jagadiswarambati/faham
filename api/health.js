import { getActiveModel } from "../lib/gemini.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    return res.status(405).json({ error: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed." } });
  }

  return res.status(200).json({
    ok: true,
    model: getActiveModel(),
    time: new Date().toISOString()
  });
}
