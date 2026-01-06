# CODEOWNERS Auto-Assign

Automatically assign reviewers to GitLab merge requests based on CODEOWNERS file.

## Features

- ✅ Parse GitHub-style CODEOWNERS files
- ✅ Automatically assign reviewers to GitLab MRs based on changed files
- ✅ Support `username-email` format for user identification
- ✅ Local execution without CI/CD or webhook server
- ✅ Configurable via TOML file or command-line arguments
- ✅ Dry-run mode for testing
- ✅ Comprehensive execution reports (text/JSON output)

## Installation

### Global Installation

```bash
pnpm add -g codeowners-auto-assign
```

### Local Installation

```bash
pnpm add -D codeowners-auto-assign
```

### Run Without Installation

```bash
npx codeowners-auto-assign --help
# or
pnpm dlx codeowners-auto-assign --help
```

## Usage

### Basic Usage

```bash
codeowners-assign \
  --gitlab-url https://gitlab.example.com \
  --gitlab-token $GITLAB_TOKEN \
  --project group/my-project \
  --codeowners-file ./CODEOWNERS
```

### Using Configuration File

Create a `config.toml` file:

```toml
[gitlab]
url = "https://gitlab.example.com"
token = "${GITLAB_TOKEN}"

[project]
id = "group/my-project"

[codeowners]
file = "./CODEOWNERS"

[filter]
mrState = "opened"
mrLabels = ["needs-review"]

[execution]
dryRun = false
concurrency = 5

[logging]
level = "info"
outputFormat = "text"

[cache]
expiration = 3600
```

Then run:

```bash
codeowners-assign --config config.toml
```

### Command-Line Options

| Option | Description | Default |
|--------|-------------|---------|
| `--config <path>` | Path to TOML configuration file | - |
| `--gitlab-url <url>` | GitLab server URL | - |
| `--gitlab-token <token>` | GitLab personal access token | - |
| `--project <id>` | Project ID or path (e.g., group/project) | - |
| `--codeowners-file <path>` | Path to CODEOWNERS file | - |
| `--mr-state <state>` | Filter MRs by state (opened/closed/merged/all) | opened |
| `--mr-labels <labels>` | Filter MRs by labels (comma-separated) | - |
| `--dry-run` | Run without actually adding reviewers | false |
| `--concurrency <number>` | Number of concurrent MR processing | 5 |
| `--log-level <level>` | Log level (debug/info/warn/error) | info |
| `--output-format <format>` | Output format (text/json) | text |

## CODEOWNERS File Format

The CODEOWNERS file follows GitHub's format:

```
# Global default owners
* globalowner1-global1@example.com globalowner2-global2@example.com

# Frontend code owners
*.js frontenddev-frontend@example.com
*.vue frontenddev-frontend@example.com
*.css zhangsan-zhangsan@example.com

# Backend code owners
*.java backendowner-backend@example.com
*.go lisi-lisi@example.com

# Specific directory owners
/docs/ docwriter-doc@example.com
/config/ devops-devops@example.com

# Multi-level path matching
**/tests/ qateam-qa@example.com

# Multiple owners
/scripts/ devops1-devops1@example.com devops2-devops2@example.com

# Override rule: API directory has dedicated team
/src/backend/ backendowner-backend@example.com
/src/backend/api/ apiteam-api@example.com
```

### User Identifier Format

User identifiers **must** follow the format: `username-email@domain.com`

- `username`: GitLab username
- `email@domain.com`: User's email address
- Connected by a dash (`-`)

Example: `johndoe-john@example.com`

### Pattern Matching Rules

- `*`: Matches any characters except `/`
- `**`: Matches any path
- `/` at start: Match from repository root
- `/` at end: Match directory and all its contents
- **Last matching rule wins** (GitHub CODEOWNERS behavior)

## GitLab Token Requirements

The GitLab token needs the following permissions:

- `api`: Full API access
- Or: `read_api` + `write_repository`

Create a personal access token at: GitLab → Settings → Access Tokens

## Environment Variables

You can use environment variables in the configuration file:

```toml
[gitlab]
token = "${GITLAB_TOKEN}"
```

Or set them directly:

```bash
export GITLAB_URL=https://gitlab.example.com
export GITLAB_TOKEN=your-token
```

## Examples

### Dry Run

Test without actually adding reviewers:

```bash
codeowners-assign \
  --config config.toml \
  --dry-run
```

### Filter MRs by Labels

```bash
codeowners-assign \
  --config config.toml \
  --mr-labels "needs-review,urgent"
```

### JSON Output

```bash
codeowners-assign \
  --config config.toml \
  --output-format json > report.json
```

### Debug Mode

```bash
codeowners-assign \
  --config config.toml \
  --log-level debug
```

## Output

### Text Output (Default)

```
=== CODEOWNERS Auto-Assign Execution Report ===

Execution Time: 2026-01-06 22:30:00
Project: group/my-project (ID: 123)
CODEOWNERS: ./CODEOWNERS (25 rules)

Processing Summary:
- Total MRs: 10
- Success: 8
- Partial Success: 1
- Failed: 1
- Skipped: 0

Reviewer Summary:
- Total Reviewers Added: 15

Detailed Results:
[OK] MR !123 "feat: add new feature"
    Added Reviewers: zhangsan, lisi (2)

[OK] MR !124 "fix: bug fix"
    Added Reviewers: wangwu (1)

[WARN] MR !125 "docs: update readme"
    Added Reviewers: zhangsan (1)
    Warning: User identifier invaliduser-invalid@example.com not found in GitLab

[FAIL] MR !126 "refactor: code cleanup"
    Error: API call failed (403 Forbidden)

Warnings (1):
- MR !125: User identifier invaliduser-invalid@example.com not found in GitLab

Errors (1):
- MR !126: API call failed (403 Forbidden)

=== Execution Completed ===
```

### JSON Output

Use `--output-format json` for structured output suitable for automation.

## Integration

### Scheduled Execution (Cron)

```bash
# Run every hour
0 * * * * cd /path/to/project && codeowners-assign --config config.toml
```

### GitLab CI/CD

`.gitlab-ci.yml`:

```yaml
assign-reviewers:
  image: node:18
  script:
    - pnpm add -g codeowners-auto-assign
    - codeowners-assign --config config.toml
  only:
    - schedules
```

### Webhook Server

You can integrate this tool into your own webhook server to automatically process MRs when they are created or updated.

## Development

### Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/codeowners-auto-assign.git
cd codeowners-auto-assign

# Install dependencies
pnpm install

# Build
pnpm build

# Run locally
node dist/cli.js --help
```

### Run in Development Mode

```bash
pnpm dev
```

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.
# CODEOWNERS Auto-Assign

Automatically assign reviewers to GitLab merge requests based on CODEOWNERS file.

## Features

- ✅ Parse GitHub-style CODEOWNERS files
- ✅ Automatically assign reviewers to GitLab MRs based on changed files
- ✅ Support `username-email` format for user identification
- ✅ Local execution without CI/CD or webhook server
- ✅ Configurable via TOML file or command-line arguments
- ✅ Dry-run mode for testing
- ✅ Comprehensive execution reports (text/JSON output)

## Installation

### Global Installation

```bash
pnpm add -g codeowners-auto-assign
```

### Local Installation

```bash
pnpm add -D codeowners-auto-assign
```

### Run Without Installation

```bash
npx codeowners-auto-assign --help
# or
pnpm dlx codeowners-auto-assign --help
```

## Usage

### Basic Usage

```bash
codeowners-assign \
  --gitlab-url https://gitlab.example.com \
  --gitlab-token $GITLAB_TOKEN \
  --project group/my-project \
  --codeowners-file ./CODEOWNERS
```

### Using Configuration File

Create a `config.toml` file:

```toml
[gitlab]
url = "https://gitlab.example.com"
token = "${GITLAB_TOKEN}"

[project]
id = "group/my-project"

[codeowners]
file = "./CODEOWNERS"

[filter]
mrState = "opened"
mrLabels = ["needs-review"]

[execution]
dryRun = false
concurrency = 5

[logging]
level = "info"
outputFormat = "text"

[cache]
expiration = 3600
```

Then run:

```bash
codeowners-assign --config config.toml
```

### Command-Line Options

| Option | Description | Default |
|--------|-------------|---------|
| `--config <path>` | Path to TOML configuration file | - |
| `--gitlab-url <url>` | GitLab server URL | - |
| `--gitlab-token <token>` | GitLab personal access token | - |
| `--project <id>` | Project ID or path (e.g., group/project) | - |
| `--codeowners-file <path>` | Path to CODEOWNERS file | - |
| `--mr-state <state>` | Filter MRs by state (opened/closed/merged/all) | opened |
| `--mr-labels <labels>` | Filter MRs by labels (comma-separated) | - |
| `--dry-run` | Run without actually adding reviewers | false |
| `--concurrency <number>` | Number of concurrent MR processing | 5 |
| `--log-level <level>` | Log level (debug/info/warn/error) | info |
| `--output-format <format>` | Output format (text/json) | text |

## CODEOWNERS File Format

The CODEOWNERS file follows GitHub's format:

```
# Global default owners
* globalowner1-global1@example.com globalowner2-global2@example.com

# Frontend code owners
*.js frontenddev-frontend@example.com
*.vue frontenddev-frontend@example.com
*.css zhangsan-zhangsan@example.com

# Backend code owners
*.java backendowner-backend@example.com
*.go lisi-lisi@example.com

# Specific directory owners
/docs/ docwriter-doc@example.com
/config/ devops-devops@example.com

# Multi-level path matching
**/tests/ qateam-qa@example.com

# Multiple owners
/scripts/ devops1-devops1@example.com devops2-devops2@example.com

# Override rule: API directory has dedicated team
/src/backend/ backendowner-backend@example.com
/src/backend/api/ apiteam-api@example.com
```

### User Identifier Format

User identifiers **must** follow the format: `username-email@domain.com`

- `username`: GitLab username
- `email@domain.com`: User's email address
- Connected by a dash (`-`)

Example: `johndoe-john@example.com`

### Pattern Matching Rules

- `*`: Matches any characters except `/`
- `**`: Matches any path
- `/` at start: Match from repository root
- `/` at end: Match directory and all its contents
- **Last matching rule wins** (GitHub CODEOWNERS behavior)

## GitLab Token Requirements

The GitLab token needs the following permissions:

- `api`: Full API access
- Or: `read_api` + `write_repository`

Create a personal access token at: GitLab → Settings → Access Tokens

## Environment Variables

You can use environment variables in the configuration file:

```toml
[gitlab]
token = "${GITLAB_TOKEN}"
```

Or set them directly:

```bash
export GITLAB_URL=https://gitlab.example.com
export GITLAB_TOKEN=your-token
```

## Examples

### Dry Run

Test without actually adding reviewers:

```bash
codeowners-assign \
  --config config.toml \
  --dry-run
```

### Filter MRs by Labels

```bash
codeowners-assign \
  --config config.toml \
  --mr-labels "needs-review,urgent"
```

### JSON Output

```bash
codeowners-assign \
  --config config.toml \
  --output-format json > report.json
```

### Debug Mode

```bash
codeowners-assign \
  --config config.toml \
  --log-level debug
```

## Output

### Text Output (Default)

```
=== CODEOWNERS Auto-Assign Execution Report ===

Execution Time: 2026-01-06 22:30:00
Project: group/my-project (ID: 123)
CODEOWNERS: ./CODEOWNERS (25 rules)

Processing Summary:
- Total MRs: 10
- Success: 8
- Partial Success: 1
- Failed: 1
- Skipped: 0

Reviewer Summary:
- Total Reviewers Added: 15

Detailed Results:
[OK] MR !123 "feat: add new feature"
    Added Reviewers: zhangsan, lisi (2)

[OK] MR !124 "fix: bug fix"
    Added Reviewers: wangwu (1)

[WARN] MR !125 "docs: update readme"
    Added Reviewers: zhangsan (1)
    Warning: User identifier invaliduser-invalid@example.com not found in GitLab

[FAIL] MR !126 "refactor: code cleanup"
    Error: API call failed (403 Forbidden)

Warnings (1):
- MR !125: User identifier invaliduser-invalid@example.com not found in GitLab

Errors (1):
- MR !126: API call failed (403 Forbidden)

=== Execution Completed ===
```

### JSON Output

Use `--output-format json` for structured output suitable for automation.

## Integration

### Scheduled Execution (Cron)

```bash
# Run every hour
0 * * * * cd /path/to/project && codeowners-assign --config config.toml
```

### GitLab CI/CD

`.gitlab-ci.yml`:

```yaml
assign-reviewers:
  image: node:18
  script:
    - pnpm add -g codeowners-auto-assign
    - codeowners-assign --config config.toml
  only:
    - schedules
```

### Webhook Server

You can integrate this tool into your own webhook server to automatically process MRs when they are created or updated.

## Development

### Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/codeowners-auto-assign.git
cd codeowners-auto-assign

# Install dependencies
pnpm install

# Build
pnpm build

# Run locally
node dist/cli.js --help
```

### Run in Development Mode

```bash
pnpm dev
```

## License

MIT

## Contributing

Contributions are welcome! Please open an issue or submit a pull request.
