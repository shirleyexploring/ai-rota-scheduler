import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({
   apiKey: process.env.OPENAI_API_KEY
});

// Define the function schema for the LLM
const functionSpec = {
  name: 'generate_rota',
  description: 'Generate a weekly rota respecting availability, hours, and roles',
  parameters: {
    type: 'object',
    properties: {
      schedule: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            day: { type: 'string' },
            shift: { type: 'string' },
            assignments: {
              type: 'array',
              items: { type: 'string' }
            }
          },
          required: ['day', 'shift', 'assignments']
        }
      }
    },
    required: ['schedule']
  }
};

app.post('/schedule', async (req, res) => {
  const { employees, shiftRequirements, availability } = req.body;

  // Build your prompt
  const prompt = `
You are a rota‐generator.
Input:
  employees: ${JSON.stringify(employees)},
  shiftRequirements: ${JSON.stringify(shiftRequirements)},
  availability: ${JSON.stringify(availability)}
Generate a weekly schedule respecting min/max hours, roles, and availability.
Return via function generate_rota.
`;

  try {
    const chat = await openai.chat.completions.create({
        model: 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        functions: [functionSpec],
        function_call: { name: 'generate_rota' }
    });

    // Parse the function arguments (the schedule)
    const args = JSON.parse(
      chat.choices[0].message.function_call.arguments
    );

    // Send back the rota
    return res.json(args);

  } catch (err) {
    console.error('OpenAI error:', err);
    return res.status(500).json({ error: 'LLM request failed' });
  }
});

const port = process.env.PORT || 3001;
app.listen(port, () => {
  console.log(`🚀 Server listening on http://localhost:${port}`);
});
