import { model, Schema } from 'mongoose';

/** Job numbers run SFP1001, SFP1002 and so on, in the order customers pay. */
const FIRST_JOB = 1001;

const jobCounterSchema = new Schema<{ _id: string; issued: number }>({
  _id: { type: String, required: true },
  issued: { type: Number, default: 0 },
});
export const JobCounter = model('JobCounter', jobCounterSchema);

const issueNext = () =>
  JobCounter.findOneAndUpdate(
    { _id: 'orders' },
    { $inc: { issued: 1 } },
    { upsert: true, new: true },
  );

/** The database hands out each number once, even if two customers pay at the same moment. */
export const nextJobNumber = async () => {
  const counter = await issueNext().catch((error: { code?: number }) => {
    // Two first-ever orders at once: the other one created the counter, so carry on from it.
    if (error.code === 11000) return issueNext();
    throw error;
  });
  return `SFP${FIRST_JOB - 1 + counter.issued}`;
};
