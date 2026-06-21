# GitHub to GitLab Mirror

A web-based tool to mirror all your GitHub repositories (including all branches) to GitLab. Supports manual sync per-repo or all repos at once with an intuitive dashboard UI.

## Features

- **Full Repository Mirroring** — Mirrors all branches, tags, and refs from GitHub to GitLab
- **Auto-Discovery** — Automatically discovers all your GitHub repositories
- **Per-Repo Sync** — Sync individual repositories with one click
- **Bulk Sync** — Sync all repositories at once with "Sync All"
- **Continuous Sync** — Detects new commits on GitHub and syncs only when changes exist
- **Web Dashboard** — Clean, responsive UI to manage all your mirrors
- **Status Tracking** — Track sync status, last commit, branch count per repo

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Runtime | Node.js + TypeScript |
| Web Framework | Express |
| HTTP Client | Axios |
| Frontend | Vanilla HTML/CSS/JS + Pico CSS |
| Config Storage | JSON file |
| Git Operations | child_process (execFile) |

## Prerequisites

- **Node.js** >= 18.x
- **Git** installed and available in PATH
- **GitHub** Personal Access Token with `repo` scope
- **GitLab** Personal Access Token with `api` and `write_repository` scopes

## Installation

### 1. Clone the repository

```bash
git clone https://github.com/omandotkom/GitHubToGitLabMigrator.git
cd GitHubToGitLabMigrator
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example env file and fill in your credentials:

```bash
cp .env.example .env
```

Edit `.env`:

```env
GITHUB_TOKEN=ghp_your_github_personal_access_token
GITHUB_USERNAME=your-github-username
GITLAB_TOKEN=glpat-your_gitlab_personal_access_token
GITLAB_URL=https://gitlab.com
GITLAB_NAMESPACE=your-gitlab-username
PORT=3010
```

### 4. Generate Required Tokens

#### GitHub Personal Access Token

1. Go to [GitHub Settings → Developer Settings → Personal Access Tokens](https://github.com/settings/tokens)
2. Click **Generate new token (classic)**
3. Give it a descriptive name (e.g., `gitlab-mirror`)
4. Select scope: **`repo`** (Full control of private repositories)
5. Click **Generate token** and copy it immediately

#### GitLab Personal Access Token

1. Go to [GitLab Settings → Access Tokens](https://gitlab.com/-/user_settings/personal_access_tokens)
2. Give it a descriptive name (e.g., `github-mirror`)
3. Select scopes: **`api`** and **`write_repository`**
4. Click **Create personal access token** and copy it immediately

## Usage

### Development Mode (with auto-reload)

```bash
npm run dev
```

### Production Mode

```bash
npm run build
npm start
```

The dashboard will be available at `http://localhost:3010` (or your configured PORT).

### Dashboard Workflow

1. **Open the dashboard** at `http://localhost:3010`
2. **Click "Settings"** to verify your tokens are configured (or configure via `.env`)
3. **Click "Discover Repos"** to fetch all your GitHub repositories
4. **Click "Sync"** on individual repos or **"Sync All"** to mirror everything

### API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/repos` | List all GitHub repositories |
| `GET` | `/api/status` | Get sync status for all repos |
| `GET` | `/api/status/:owner/:repo` | Get sync status for a specific repo |
| `POST` | `/api/config` | Update configuration (tokens, settings) |
| `POST` | `/api/discover` | Auto-discover GitHub repos into config |
| `POST` | `/api/sync/:owner/:repo` | Sync a specific repository |
| `POST` | `/api/sync-all` | Sync all configured repositories |

## How It Works

The mirroring process for each repository:

```
1. Check latest commit SHA on GitHub (via API)
2. Compare with last synced commit in config
3. If up-to-date → skip
4. If changes detected:
   a. Ensure GitLab project exists (create if not)
   b. git clone --mirror from GitHub (bare clone with all refs)
   c. Set GitLab as push remote
   d. git push --mirror to GitLab (all branches, tags, refs)
   e. Cleanup temporary clone
   f. Update config with new commit SHA and timestamp
```

### What Gets Mirrored

- All branches (including `main`, `develop`, feature branches, etc.)
- All tags
- All commit history
- Git refs (notes, etc.)

## Project Structure

```
GitHubToGitLabMigrator/
├── src/
│   ├── index.ts              # Express server entry point
│   ├── config.ts             # Configuration management (load/save/update)
│   ├── types.ts              # TypeScript type definitions
│   ├── routes/
│   │   ├── repos.ts          # GET /api/repos endpoint
│   │   ├── sync.ts           # Sync endpoints (single, all, discover)
│   │   └── status.ts         # Status and config endpoints
│   └── services/
│       ├── github.ts         # GitHub API client (repos, branches, commits)
│       ├── gitlab.ts         # GitLab API client (projects, namespaces)
│       └── mirror.ts         # Git mirror engine (clone + push)
├── public/
│   ├── index.html            # Dashboard HTML
│   ├── style.css             # Custom styles
│   └── app.js                # Frontend JavaScript
├── config.json               # Persisted configuration (auto-generated)
├── temp/                     # Temporary bare clones (auto-cleaned)
├── .env                      # Environment variables (create from .env.example)
├── .env.example              # Environment variables template
├── .gitignore
├── package.json
└── tsconfig.json
```

## Configuration

### Via `.env` File (Recommended)

Set your credentials in the `.env` file before starting the server.

### Via Dashboard UI

Click the **Settings** button in the dashboard to configure tokens and preferences through the web interface.

### Config File (`config.json`)

This file is auto-generated and managed by the application. Structure:

```json
{
  "github": {
    "token": "ghp_xxx",
    "username": "your-username"
  },
  "gitlab": {
    "token": "glpat-xxx",
    "url": "https://gitlab.com",
    "namespace": "your-username"
  },
  "repos": [
    {
      "githubOwner": "your-username",
      "githubRepo": "my-repo",
      "gitlabProjectId": 12345,
      "gitlabPath": "your-username/my-repo",
      "branches": 5,
      "lastGitHubCommit": "abc1234...",
      "lastSyncTime": "2026-06-21T10:00:00Z",
      "status": "synced",
      "errorMessage": null
    }
  ],
  "settings": {
    "visibility": "private"
  }
}
```

### Status Values

| Status | Description |
|--------|-------------|
| `pending` | Discovered but never synced |
| `syncing` | Currently being mirrored |
| `synced` | Successfully mirrored |
| `up-to-date` | No new commits since last sync |
| `error` | Sync failed (check `errorMessage`) |

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server with hot reload |
| `npm run build` | Compile TypeScript to JavaScript |
| `npm start` | Start production server |

## Troubleshooting

### "Not configured" error

Make sure all required environment variables are set in `.env` or via the Settings UI.

### Git clone/push fails

- Verify Git is installed: `git --version`
- Check GitHub token has `repo` scope
- Check GitLab token has `api` + `write_repository` scopes
- Ensure the repository isn't empty (empty repos can't be mirrored)

### Rate limiting

- **GitHub API**: 5,000 requests/hour with authentication
- **GitLab API**: 2,000 requests/minute (varies by instance)

If you hit rate limits, wait and retry.

### Large repositories

Mirroring large repos may take time. The default timeout is 5 minutes per git operation. For very large repos, you may need to increase the timeout in `src/services/mirror.ts`.

## Security Notes

- Never commit your `.env` file or `config.json` with real tokens
- Tokens are stored in `config.json` after first configuration via UI
- Use environment variables in production deployments
- Consider using a secrets manager for production use

## License

ISC

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request
