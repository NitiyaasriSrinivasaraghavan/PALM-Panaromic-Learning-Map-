
import express from 'express';
import { MongoClient } from 'mongodb';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

// ==========================================
// PASTE YOUR MONGODB URI BELOW
// ==========================================
const MONGODB_URI = "mongodb://localhost:27017";
const DATABASE_NAME = "palm_ai_db";
// ==========================================

let client = null;
let db = null;

const getDb = async () => {
  // If already connected, return the existing database instance
  if (db && client) return db;
  
  try {
    console.log("Connecting to MongoDB via hardcoded URI...");
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db(DATABASE_NAME);
    console.log("Successfully connected to MongoDB.");
    return db;
  } catch (err) {
    console.error("Failed to connect to MongoDB:", err.message);
    throw err;
  }
};

app.post('/api/query', async (req, res) => {
  const { action, collection, body } = req.body;

  try {
    const database = await getDb();
    const coll = database.collection(collection);
    let result;

    switch (action) {
      case 'find':
        result = await coll.find(body.filter || {}).toArray();
        return res.json({ documents: result });
      case 'insertOne':
        result = await coll.insertOne(body.document);
        return res.json({ insertedId: result.insertedId });
      case 'insertMany':
        result = await coll.insertMany(body.documents);
        return res.json({ insertedIds: result.insertedIds });
      case 'updateOne':
        result = await coll.updateOne(body.filter, body.update);
        return res.json({ modifiedCount: result.modifiedCount });
      case 'deleteOne':
        result = await coll.deleteOne(body.filter);
        return res.json({ deletedCount: result.deletedCount });
      default:
        return res.status(400).json({ error: "Invalid Action" });
    }
  } catch (err) {
    console.error("Bridge Error:", err.message);
    res.status(500).json({ error: err.message });
  }
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`PALM Node.js Bridge active at http://localhost:${PORT}`);
  console.log(`Target Database: ${DATABASE_NAME}`);
});
