import express from 'express';
import * as path from 'path';
import * as dotenv from 'dotenv';
import reposRouter from './routes/repos';
import syncRouter from './routes/sync';
import statusRouter from './routes/status';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/api', reposRouter);
app.use('/api', syncRouter);
app.use('/api', statusRouter);

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`GitHub to GitLab Mirror running on http://localhost:${PORT}`);
});
