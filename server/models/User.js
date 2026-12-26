import mongoose from "mongoose";

const historySchema = new mongoose.Schema(
  {
    gameName: {
      type: String,
      required: true,
    },
    playedAt: {
      type: Date,
      default: Date.now,
    },
    result: {
      type: String,
      enum: ["played", "won", "lost", "draw"],
      default: "played",
    },
    xpEarned: {
      type: Number,
      default: 5,
    },
  },
  { _id: false }
);

const gameProgressSchema = new mongoose.Schema({
  gameName: { type: String, required: true },
  wins: { type: Number, default: 0 },
  losses: { type: Number, default: 0 },
  draws: { type: Number, default: 0 },
  unlockedLevel: { type: Number, default: 1 },
  levelWins: { type: Map, of: Number, default: {} },
}, { _id: false });

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
      unique: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      unique: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    avatarUrl: {
      type: String,
      default: "",
    },

    bio: {
      type: String,
      maxlength: 160,
      default: "",
    },

    xp: {
      type: Number,
      default: 0,
    },

    level: {
      type: Number,
      default: 1,
    },

    gamesPlayed: {
      type: Number,
      default: 0,
    },

    gamesWon: {
      type: Number,
      default: 0,
    },

    gamesLost: {
      type: Number,
      default: 0,
    },

    gamesDrawn: {
      type: Number,
      default: 0,
    },

    gameHistory: {
      type: [historySchema],
      default: [],
    },

    gameProgress: { type: [gameProgressSchema], default: [] },

    lastDailyReward: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Public player profile
userSchema.methods.publicProfile = function () {
  return {
    id: this._id,
    username: this.username,
    email: this.email,
    avatarUrl: this.avatarUrl,
    bio: this.bio,
    xp: this.xp,
    level: this.level,
    gamesPlayed: this.gamesPlayed,
    gamesWon: this.gamesWon,
    gamesLost: this.gamesLost,
    gamesDrawn: this.gamesDrawn,

    gameHistory: this.gameHistory.slice(-10).reverse(),
    gameProgress: this.gameProgress,

    achievements: [
      ...(this.gamesPlayed >= 1 ? ["First Game"] : []),
      ...(this.gamesPlayed >= 10 ? ["Dedicated Player"] : []),
      ...(this.gamesWon >= 5 ? ["Five Victories"] : []),
      ...(this.xp >= 500 ? ["XP Collector"] : []),
    ],

    createdAt: this.createdAt,
  };
};

// Automatically calculate player level before saving
userSchema.pre("save", function () {
  this.level = Math.floor(this.xp / 100) + 1;
});

// Export User model
const User = mongoose.model("User", userSchema);

export default User;