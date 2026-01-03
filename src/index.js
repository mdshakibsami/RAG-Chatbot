import express from "express";
import cors from "cors";
import chatting from "./query.js";

const app = express();

//========================= All Middlewares  ============================
app.use(express.json());
app.use(cors());
const PORT = 3000;

// Basic route
app.get("/", (req, res) => {
  res.send("Hello World! This is my backend.");
});

app.post("/chat", async (req, res) => {
  const { message } = req.body;

  console.log("===========", message.text);
  const queryFromUser = message.text;
  const result = await chatting(queryFromUser);
  console.log("result==========", result);

  res.json({ result });
});


// Start the server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
