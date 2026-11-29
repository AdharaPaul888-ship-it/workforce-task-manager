const mongoose = require("mongoose");
const toJSON = require("./plugins/toJSON");

const notificationSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    recipients: [{ type: mongoose.Schema.Types.ObjectId, ref: "User", index: true }],
    audiencePerm: { type: String },
    audienceRole: { type: String },
    audienceDept: { type: String },
    isBroadcast: { type: Boolean, default: false },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    senderName: { type: String, default: "System" },
    title: { type: String, required: true },
    message: { type: String, required: true },
    category: {
      type: String,
      enum: [
        "announcement",
        "deadline",
        "attendance",
        "leave",
        "payroll",
        "timesheet",
        "plan",
        "security",
        "recruitment",
        "onboarding",
      ],
      default: "announcement",
      index: true,
    },
    priority: {
      type: String,
      enum: ["Low", "Normal", "High", "Urgent"],
      default: "Normal",
    },
    type: {
      type: String,
      enum: ["alert", "reminder", "update", "announcement"],
      default: "alert",
    },
    linkTab: { type: String },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    expiresAt: { type: Date },
  },
  { timestamps: true }
);

notificationSchema.index({ tenant: 1, createdAt: -1 });
notificationSchema.index({ tenant: 1, category: 1 });

notificationSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = mongoose.model("Notification", notificationSchema);
