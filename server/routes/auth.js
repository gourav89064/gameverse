import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
const makeToken = user => jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/register", async (req, res) => {
  try {
    const username = String(req.body.username || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return res.status(400).json({ message: "Username must be 3–20 characters and use letters, numbers or underscores." });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: "Enter a valid email address." });
    if (password.length < 8) return res.status(400).json({ message: "Password must be at least 8 characters." });
    const exists = await User.findOne({ $or: [{ email }, { username }] });
    if (exists) return res.status(409).json({ message: "That email or username is already registered." });
    const hash = await bcrypt.hash(password, 12);
    const user = await User.create({ username, email, password: hash });
    res.status(201).json({ token: makeToken(user), user: user.publicProfile() });
  } catch (error) { console.error(error); res.status(500).json({ message: "Could not create account." }); }
});

router.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    const user = await User.findOne({ email }).select("+password");
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: "Incorrect email or password." });
    res.json({ token: makeToken(user), user: user.publicProfile() });
  } catch (error) { console.error(error); res.status(500).json({ message: "Could not log in." }); }
});

router.get("/me", requireAuth, (req, res) => res.json({ user: req.user.publicProfile() }));

router.patch("/me", requireAuth, async (req, res) => {
  const { username, bio, avatarUrl } = req.body;
  if (username !== undefined) {
    const clean = String(username).trim();
    if (!/^[A-Za-z0-9_]{3,20}$/.test(clean)) return res.status(400).json({ message: "Username must be 3–20 characters." });
    const taken = await User.findOne({ username: clean, _id: { $ne: req.user._id } });
    if (taken) return res.status(409).json({ message: "That username is already taken." });
    req.user.username = clean;
  }
  if (bio !== undefined) req.user.bio = String(bio).slice(0, 160);
  if (avatarUrl !== undefined) {
    const value = String(avatarUrl);
    if (value.length > 500 || (value && !/^https:\/\//i.test(value))) return res.status(400).json({ message: "Avatar must be an HTTPS image URL." });
    req.user.avatarUrl = value;
  }
  await req.user.save();
  res.json({ user: req.user.publicProfile() });
});

export default router;
