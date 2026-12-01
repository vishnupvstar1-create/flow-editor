import express from 'express';
import cors from 'cors';
import fs from 'node:fs/promises';
import path from 'node:path';

interface SavedFlow {
  id: string;
  name: string;
  updatedAt: string;
  nodes: unknown[];
  edges: unknown[];
}

const app = express();
const PORT = process.env.PORT || 4000;
const DATA_DIR = path.join(__dirname, '..', 'data');
const DATA_FILE = path.join(DATA_DIR, 'flows.json');

app.use(cors());
app.use(express.json({ limit: '2mb' }));

async function readFlows(): Promise<SavedFlow[]> {
  try {
    const raw = await fs.readFile(DATA_FILE, 'utf-8');
    return JSON.parse(raw) as SavedFlow[];
  } catch {
    return [];
  }
}

async function writeFlows(flows: SavedFlow[]): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DATA_FILE, JSON.stringify(flows, null, 2), 'utf-8');
}

// List all saved flowcharts (metadata only)
app.get('/api/flows', async (_req, res) => {
  const flows = await readFlows();
  const summaries = flows.map(({ id, name, updatedAt, nodes, edges }) => ({
    id,
    name,
    updatedAt,
    nodeCount: nodes.length,
    edgeCount: edges.length,
  }));
  res.json(summaries);
});

// Load a single saved flowchart by ID
app.get('/api/flows/:id', async (req, res) => {
  const id = String(req.params.id);
  const flows = await readFlows();
  const found = flows.find((f) => f.id === id);

  if (!found) {
    res.status(404).json({ error: 'Flowchart not found' });
    return;
  }

  res.json(found);
});

// Save a new flowchart or overwrite an existing one
app.post('/api/flows', async (req, res) => {
  const { id, name, nodes, edges } = req.body as Partial<SavedFlow>;

  if (!name?.trim() || !Array.isArray(nodes) || !Array.isArray(edges)) {
    res.status(400).json({ error: 'Name, nodes, and edges are required' });
    return;
  }

  const flows = await readFlows();
  const now = new Date().toISOString();
  const flowId = id || `flow-${Date.now()}`;

  const record: SavedFlow = {
    id: flowId,
    name: name.trim(),
    updatedAt: now,
    nodes,
    edges,
  };

  const existingIndex = flows.findIndex((f) => f.id === flowId);
  if (existingIndex >= 0) {
    flows[existingIndex] = record;
  } else {
    flows.unshift(record);
  }

  await writeFlows(flows);
  res.status(201).json(record);
});

// Delete a saved flowchart by ID
app.delete('/api/flows/:id', async (req, res) => {
  const id = String(req.params.id);
  const flows = await readFlows();
  const filtered = flows.filter((f) => f.id !== id);

  if (filtered.length === flows.length) {
    res.status(404).json({ error: 'Flowchart not found' });
    return;
  }

  await writeFlows(filtered);
  res.status(204).send();
});

app.listen(PORT, () => {
  console.log(`Flow API running on http://localhost:${PORT}`);
});