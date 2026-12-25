import Agent from "./models/Agent";
import { many, plain } from "./connection";

export const listAgents = () => many(Agent.find().sort({ name: 1 }));

export const getAgent = async (id) => plain(await Agent.findById(id).lean());

export async function saveAgent(id, data) {
  if (id) {
    return plain(await Agent.findByIdAndUpdate(id, data, { new: true, runValidators: true }).lean());
  }
  const doc = await Agent.create(data);
  return plain(doc.toObject());
}

export const removeAgent = (id) => Agent.findByIdAndDelete(id);
