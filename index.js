const express = require('express');
const cors = require('cors');
const Anthropic = require('@anthropic-ai/sdk');
require('dotenv').config();

const app = express();

// Allow requests from your frontend
app.use(cors({
  origin: ['http://localhost:3000', 'https://*.vercel.app'],
  credentials: true
}));

app.use(express.json());

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Smart lookup endpoint
app.post('/api/smart-lookup', async (req, res) => {
  try {
    const { productName } = req.body;
    
    if (!productName) {
      return res.status(400).json({ error: 'Product name required' });
    }
    
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY
    });
    
    const prompt = `Search the web for current information about this product: "${productName}"

Find and return the following in JSON format:
{
  "name": "Full product name",
  "brand": "Brand name",
  "category": "One of: Electronics, Furniture, Appliances, Tools, Jewelry, Collectibles, Clothing, Kitchen, Sports & Outdoor, Other",
  "description": "Brief 2-3 sentence description of the product",
  "originalMSRP": <number or null>,
  "currentRetailPrice": <number or null>,
  "estimatedResaleValue": <number or null>,
  "confidence": "high/medium/low"
}

Search for recent eBay sold listings to determine accurate resale value.
Return ONLY the JSON, no other text.`;
    
    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      tools: [{
        type: "web_search_20250305",
        name: "web_search"
      }],
      messages: [{
        role: 'user',
        content: prompt
      }]
    });
    
    // Extract text from response
    const textContent = message.content
      .filter(block => block.type === 'text')
      .map(block => block.text)
      .join('\n');
    
    // Remove markdown code blocks if present
    const jsonText = textContent.replace(/```json\n?|\n?```/g, '').trim();
    
    // Parse JSON
    const result = JSON.parse(jsonText);
    
    res.json({
      success: true,
      data: result
    });
    
  } catch (error) {
    console.error('Smart lookup error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// For Vercel serverless
if (process.env.VERCEL) {
  module.exports = app;
} else {
  // For local development
  const PORT = process.env.PORT || 3001;
  app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
  });
}