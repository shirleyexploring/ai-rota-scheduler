import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createRotaGenerator } from './scheduling/index.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const rotaGeneratorPromise = createRotaGenerator();

app.post('/schedule', async (req, res) => {
  const { employees, staffingPatterns, availability } = req.body || {};

  if (!Array.isArray(employees) || !Array.isArray(staffingPatterns) || !availability) {
    return res.status(400).json({
      error: 'Invalid request. Expected employees, staffingPatterns, and availability.',
    });
  }

  try {
    const generator = await rotaGeneratorPromise;
    const result = await generator.generate({
      employees,
      staffingPatterns,
      availability,
    });

    return res.json({
      schedule: result.schedule || [],
      warnings: result.warnings || [],
    });
  } catch (err) {
    console.error('Rota generation error:', err);
    return res.status(500).json({
      error: 'Rota generation failed. Please check your staffing setup and try again.',
    });
  }
});

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`🚀 Server listening on http://localhost:${port}`);
});
