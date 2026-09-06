# Git Workflow - Guide

* [Policy](#policy)
* [Creating Tasks](#creating-tasks)
  * [Where to Create Tasks?](#where-to-create-tasks)
* [Creating Branches](#creating-branches)
  * [Branch Types](#branch-types)
  * [Branch Naming Format](#branch-naming-format)
* [Creating Commits](#creating-commits)
  * [Commit Format](#commit-format)
  * [Commit Types](#commit-types)
* [Creating Pull Requests](#creating-pull-requests)
  * [Where to Create PR?](#where-to-create-pr)
  * [PR Title Format](#pr-title-format)
  * [Configure PR Right Panel](#configure-pr-right-panel)
  * [Close PR and Merge Branch](#close-pr-and-merge-branch)

---

## Policy

### 1. One Task - One Branch - One PR

**Rule:** Each task must have exactly one branch and one pull request.

- Create one branch per task
- One PR per branch
- Do not mix multiple tasks in one PR
- Do not work on multiple tasks in one branch

### 2. Delete Branch After Merge

**Rule:** Delete the branch both locally and remotely after merge.

## Creating Tasks

### Where to Create Tasks?

Go to: **GitHub → Projects → [Your Project] → Add Item → Create a new issue**

### Task Format

**Title:**
```
TASK: [short task description]
```

**Description:**
```
[additional details - optional]
```

### Examples

```
Title: TASK: Add dark mode toggle
Description: Button in navbar, localStorage persistence

---

Title: TASK: Fix login validation
Description: Password validation error

---

Title: TASK: Refactor authentication
Description: Simplify authentication logic
```

### Save Task

Click **Create** → Task appears in project → **Remember the code** (e.g. `6`)

---

## Creating Branches

### Branch Types

| Type | Prefix | Description |
|------|--------|-------------|
| New feature | `feature` | New functionality in application |
| Bug fix | `bugfix` | Bug or defect fix |
| Refactoring | `refactor` | Code changes without changing behavior |
| Documentation | `docs` | Documentation updates or additions |
| Tests | `test` | Adding new tests |
| CI/CD | `ci` | CI/CD configuration changes |

### Branch Naming Format

```
{type}/issue-{code}-{description}
```

**Where:**
- `{type}` - one of: feature, bugfix, refactor, docs, test, ci
- `{code}` - task number from GitHub Projects
- `{description}` - short description, max 2-3 words, lowercase, hyphens instead of spaces

### Examples

```
feature/issue-6-dark-mode
bugfix/issue-12-login-error
refactor/issue-8-simplify-auth
docs/issue-3-api-guide
test/issue-9-unit-tests
ci/issue-5-github-actions
```

---

## Creating Commits

### Commit Format

```
<type>: <description>
```

### Commit Types

| Type | Description | Example |
|------|-------------|---------|
| `feat` | New functionality | `feat: add dark mode toggle` |
| `fix` | Bug fix | `fix: resolve login validation` |
| `refactor` | Code changes | `refactor: simplify auth logic` |
| `docs` | Documentation | `docs: update API guide` |
| `style` | Formatting | `style: fix indentation` |
| `test` | Tests | `test: add login tests` |
| `chore` | Dependency changes | `chore: update dependencies` |

### Rules

- Start with lowercase
- No period at the end
- Use imperative mood (add, not added)
- Description should be specific and clear

### Correct Commits

```bash
git commit -m "feat: add dark mode toggle button"
git commit -m "fix: resolve null pointer exception"
git commit -m "refactor: simplify authentication logic"
```

---

## Creating Pull Requests

### Where to Create PR?

GitHub will automatically suggest: **Compare & pull request** (banner at top of page)

Or: **Pull Requests → New Pull Request**

### PR Title Format

```
[issue-{code}] {type}: {description}
```

**Where:**
- `{code}` - task number from GitHub Projects
- `{type}` - one of: feat, fix, refactor, docs, test, chore
- `{description}` - clear, concise description

### PR Title Examples

```
[issue-6] feat: add dark mode support
[issue-12] fix: resolve login validation error
[issue-8] refactor: simplify authentication logic
[issue-3] docs: update API documentation
[issue-9] test: add login form tests
```

### Configure PR Right Panel

**1. Link to Task**
- Click **"Development"** on the right side
- Select your task from the list
- Task will be linked to PR

**2. Assign Reviewers**
- Click **"Reviewers"** on the right side
- Select minimum 1 reviewer
- Can select multiple reviewers

### Close PR and Merge Branch

We use **Squash Merge** to keep commit history clean.

**In the description, add this line:**
```
Close #6
```

### Merge Steps

1. Make sure all tests pass
2. Click **"Squash and merge"**
3. GitHub will auto-generate the commit title based on your PR title
   - Do NOT change this title
4. In the commit description, add: `Close #{task-number}`
5. Click **"Confirm squash and merge"**

After merge:
- Your branch will be deleted
- The task will automatically close
- PR will be marked as merged

### Final Result

After you click "Squash and merge", the commit in main branch will look like this:

**Commit Title:**
```
[issue-6] feat: add dark mode support (#42)
```

**Commit Description:**
```
...
Close #6
```