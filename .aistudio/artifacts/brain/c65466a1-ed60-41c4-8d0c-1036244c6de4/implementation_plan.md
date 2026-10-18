# GitHub Integration & Pull Implementation Plan

This plan establishes the architecture and safe workflows for pulling, syncing, and integrating code, assets, or repositories from GitHub into this project without breaking the existing Zaqoota 3D/AR restaurant application.

## User Review & Critical Decisions

> [!IMPORTANT]
> The workspace environment has **Git 2.34.1** installed and ready. Because this application already contains working Supabase integrations, 3D model loaders, and camera AR pipelines, a blind or destructive `git pull` could overwrite vital project configurations. Please review the recommended safe pull approach below.

- **Option A (Recommended — Safe Staging Import)**: Clone the GitHub repository into a temporary directory (`/tmp/github-import`), inspect contents, and selectively merge or copy the required files, components, or 3D assets into the project.
- **Option B (Direct Remote Connection)**: Initialize Git in the project root, attach the remote (`git remote add origin <URL>`), and fetch/merge into a dedicated branch.

---

### 1. Overview & Core Concept

- **What It Does**: Enables importing codebases, design components, 3D models (GLB/USDZ), or feature updates from an external GitHub repository into the current AI Studio application.
- **Target Workflow**: Developers or restaurant owners looking to bring in custom menu components, existing frontend templates, or 3D asset libraries stored in private or public GitHub repositories.
- **Key Value**: Provides seamless integration with standard Git version control while safeguarding existing project features, environment secrets, and build dependencies.

---

### 2. Supported GitHub Workflows

```
┌─────────────────────────────────────────────────────────────┐
│                       GitHub Remote                         │
│             (Public URL or Private Repo + Token)            │
└──────────────┬──────────────────────────────┬───────────────┘
               │                              │
     [Selective Asset Import]       [Full Codebase Sync]
               │                              │
               ▼                              ▼
┌─────────────────────────────┐┌──────────────────────────────┐
│ Staging Area (/tmp/import)  ││    Workspace Git Remote      │
│  - Clone target repo        ││  - git init & add remote     │
│  - Select assets/components ││  - git fetch origin          │
│  - Copy without overwrite   ││  - Selective branch merge    │
└──────────────┬──────────────┘└──────────────┬───────────────┘
               │                              │
               └──────────────┬───────────────┘
                              │
                              ▼
               ┌──────────────────────────────┐
               │    Zaqoota App Workspace     │
               │   (Preserves 3D, AR & DB)    │
               └──────────────────────────────┘
```

#### Workflow 1: Public Repository Pull
- Can be pulled immediately using `git clone --depth 1 <URL>` or `curl` without authentication.
- Ideal for open-source component libraries, 3D asset packs, or templates.

#### Workflow 2: Private Repository Pull
- Can be accessed using a GitHub Personal Access Token (PAT) formatted in the clone URL:
  `https://<TOKEN>@github.com/<owner>/<repo>.git`
- Tokens are kept in memory during the execution turn and never written to tracked application files.

#### Workflow 3: Bidirectional Sync (Pull & Push)
- Initializes `.git` in the root folder, configures `.gitignore` to protect sensitive files and node_modules, and sets up a branch pointing to your target repository.

---

### 3. Key Technical Decisions & Trade-Offs

- **Staged Clone vs. Direct Root Clone**:
  - *Chosen Approach*: Staged clone into `/tmp` before copying.
  - *Why*: Direct cloning over an existing directory with running dev server can trigger file locks, delete `package.json` dependencies, or erase custom components.
  - *Alternatives Considered*: Direct `git pull origin main --force` was ruled out because it risks wiping working AR fixes and Supabase configuration.

- **Dependency Reconciliation**:
  - When pulling dependencies from another repo, `package.json` entries will be audited and installed via `install_applet_package` to avoid package conflicts with React 19 and Tailwind CSS.

---

### 4. Technical Execution Steps

1. **Provide Repository Details**:
   - Provide the GitHub repository URL and specify whether you want to import the entire project or specific files/folders.
2. **Execute Staging Fetch**:
   - Fetch remote files into an isolated directory.
3. **Merge & Validate**:
   - Transfer requested code/assets into the active codebase.
   - Run linter and compiler (`compile_applet`) to ensure clean build.
