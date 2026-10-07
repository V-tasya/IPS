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

**Note:** Branches will be deleted automaticaly (after merge).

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
[issue-<code>] <type>: <description>
```

**Where:**
- `<code>` — Standard GitHub Issue number (e.g., `10`, `11`, `12`)
- `<type>` - One of: feat, fix, refactor, docs, test, chore
- `<description>` — Clear, concise summary of changes

### PR Title Examples

```
[issue-6] feat: Automated PR template and validation rules
[issue-7] fix: PostgreSQL database configuration via Docker Compose
[issue-10] docs: Design UML database schema diagram
```

### Configure PR Right Panel

**1. Assign Reviewers**
- Click **"Reviewers"** on the right side
- Select minimum 1 reviewer
- Can select multiple reviewers

<!-- **2. Assignees & Projects**
- Select yourself in **"Assignees"**.
- Ensure the project board **"ZPI Indoor Positioning"** is selected under **"Projects"**. -->

**2. Development (Link Issue)**
- Click **"Development"** on the right side.
- Select the relevant task (e.g., `#11`) from the list.
- *Note:* This visually links the issue to the PR on GitHub, while adding `Closes #11` to the description ensures automatic closing upon merge.

---

### Linking and Auto-Closing Issues

To ensure GitHub automatically closes the issue on GitHub Projects after merging, **you MUST add this line to the PR description body**:

```
Closes #<issue-number>
Example: Closes #11
```

### Close PR and Merge Branch

We use **Squash Merge** to keep the `master` history clean and linear.

**Merge Steps**

1. Ensure all CI status checks are green (PR Title, Issue Link, Linters).
2. Get at least **1 Approval** from a reviewer.
3. Click **"Squash and merge"**.
4. GitHub will auto-generate the commit title based on your PR title — **do NOT modify it**.
5. Click **"Confirm squash and merge"**.

**After Merge:**
- The feature branch will be automatically deleted.
- The linked issue will automatically move to **Done** and close on the project board.

### Final Result in `master` Branch History

After you click "Squash and merge", the commit in main branch will look like this:

**Commit Title:**
```
[issue-11] feat: Automated PR template and validation rules (#42)
```

**Commit Description:**
```
Closes #11
```