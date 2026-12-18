import mongoose from "mongoose";

const CodeSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, trim: true, index: true },
    fileName: { type: String, required: true, trim: true },
    language: { type: String, required: true },
    content: { type: String, default: "" },
  },
  {
    timestamps: true,
  }
);

CodeSchema.index({ roomId: 1, fileName: 1 }, { unique: true });

export default mongoose.models.Code || mongoose.model("Code", CodeSchema);
