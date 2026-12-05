# abxdm — Markdown Corpus Catalog

工具化管理与基线编目 `docs/content/raw/` 中的原始 Markdown 语料。项目使用零依赖 TypeScript（Node.js 22 原生运行 `.ts`），提供目录扫描、文件名元数据解析、编码清洗、SHA-256 指纹、确定性分类、清单校验与结构化内容索引能力。

## 目录结构

```text
abxdm/
├── README.md                     # 本使用文档
├── CHANGELOG.md                  # 版本变更记录
├── package.json                  # npm 脚本入口
├── schemas/
│   └── content.schema.json       # 六字段 front-matter JSON Schema（draft 2020-12）
├── scripts/
│   ├── build-catalog.ts          # 生成基线清单 catalog.json 的 CLI
│   └── build-content-index.ts    # 运行内容流水线生成 index.json 的 CLI
├── src/
│   ├── core/
│   │   ├── catalog.ts            # 清单生成、校验与加载
│   │   ├── document.ts           # 文件名解析、元数据与内容指纹
│   │   ├── loader.ts / parser.ts / classifier.ts / index.ts / pipeline.ts
│   │   ├── classification/       # 敏感主题复核标签与风险评分
│   │   ├── index-builder/        # 稳定 ID、冲突消解
│   │   ├── metadata/             # front-matter、slug、日期派生
│   │   └── types.ts              # 流水线输入输出契约
│   ├── utils/
│   │   ├── errors.ts             # 类型化错误与边界校验辅助函数
│   │   ├── fs.ts                 # 路径约束、UTF-8 读取与 JSON 写入
│   │   ├── filename-parser/      # 编码、日期、中文标题规范化
│   │   └── logging/              # 结构化 stderr 诊断
│   ├── tests/ (tests/)
│   │   ├── fixtures/             # 独立确定性测试语料与清单样本
│   │   ├── helpers/              # 临时目录辅助工具
│   │   └── unit/                 # 核心逻辑单元测试
│   └── docs/
│       ├── ARCHITECTURE.md       # 架构与数据流说明
│       ├── API.md                # 模块与 CLI 接口参考
│       ├── CONTENT_GUIDELINES.md # 语料命名、编码与贡献规范
│       └── content/
│           ├── catalog.json      # 语料基线清单
│           ├── index.json        # 结构化内容索引
│           └── raw/              # 原始 Markdown 语料（500 个文件）
```

> 上图中 `tests/`、`docs/` 位于仓库根目录，与 `src/` 平级。

## 环境要求

- Node.js >= 22.0.0（原生支持直接执行 `.ts` 与 `node --test`）
- 无需安装第三方依赖（`npm install` 不是必需步骤）

## 安装与快速开始

仓库自带全部源码与语料，直接克隆即可使用：

```bash
git clone <repository-url> abxdm
cd abxdm
node --version   # 需要 v22.0.0 或更高

# 校验当前清单与运行单元测试
npm run catalog:build
npm run catalog:verify
npm test
```

如需从 npm 脚本运行，所有命令均通过 `package.json` 定义；无需构建产物或编译步骤。

## 常用命令

```bash
# 重新生成基线清单（默认写入 docs/content/catalog.json）
npm run catalog:build

# 生成并校验清单（生成后重新加载并输出文档数）
npm run catalog:verify

# 生成结构化内容索引（load -> parse -> classify -> index）
node scripts/build-content-index.ts --out docs/content/index.json

# 直接调用 CLI（支持自定义路径与紧凑输出）
node scripts/build-catalog.ts --root docs/content/raw --out docs/content/catalog.json
node scripts/build-catalog.ts --compact --help
node scripts/build-content-index.ts --root docs/content/raw --compact

# 运行单元测试 / 带覆盖率运行
npm test
npm run test:coverage
```

两个 CLI 均支持 `--root DIR`、`--out FILE`、`--compact`、`-h/--help`。`--compact` 输出单行紧凑 JSON，默认输出 2 空格缩进的格式化 JSON；未知选项或缺少选项值会触发 `INVALID_ARGUMENT`。

## 完整使用流程

### 1. 编目与校验基线清单

`buildCatalog(corpusRoot, options)` 扫描 `*.md` 文件（忽略其他扩展名），解析文件名元数据，计算 UTF-8 字节数和 SHA-256 内容摘要，并消解重复路径与稳定 ID 冲突。`scripts/build-catalog.ts` 写入前校验一次、写入后重新加载再校验一次，确保落盘文件可被 `loadCatalog` 读取。

```bash
npm run catalog:build
npm run catalog:verify
```

`docs/content/catalog.json` 记录：

- `schemaVersion`：清单格式版本（当前代码为 `2`；仓库内已提交的基线文件为早期 `1` 版本，`npm run catalog:build` 会将其升级为 v2）
- `generatedAt`：生成时间（ISO-8601 字符串或 `null`；库调用默认为 `null`，CLI 写入当前时间）
- `corpusRoot`：语料相对目录
- `count` / `uniqueSha256`：文档总数与唯一内容哈希数
- `publishers` / `years`：去重排序后的来源与年份列表
- `conflicts`：确定性冲突消解记录（重复路径、ID 冲突）
- `documents[]`：每条记录包含 `id`、`filename`、`path`、`publisher`、`year`、`title`、`section`、`hasInvisibleCharacters`、`bytes`、`sha256`

`id` 由编码规范化后的路径、文件名与内容摘要拼接后取 SHA-256 前 12 位派生，在文件名稳定时保持不变；`hasInvisibleCharacters` 标记文件名中是否含 BOM 或零宽/双向不可见字符，便于后续清洗。

### 2. 运行内容流水线

`runContentPipeline(corpusRoot, options)` 将四个可独立使用的阶段串联起来：

| 阶段 | 模块 | 职责 |
| --- | --- | --- |
| 1. Load | `src/core/loader.ts` | 读取语料，支持 `limit`、`include`、`maxBytes` 过滤，校验路径 containment |
| 2. Parse | `src/core/parser.ts` | 解析可选 YAML 子集 front-matter，清理 BOM/CRLF 与编码噪声，提取链接与 `更新时间` |
| 3. Classify | `src/core/classifier.ts` | 按有序加权规则判定 `promotional` / `informational` / `unclassified`，给出置信度与命中规则 |
| 4. Index | `src/core/index.ts` | 聚合 `count`、`uniqueSha256`、`publishers`、`years`、`classes`、`linkHosts` 与有序 `documents` |

```bash
node scripts/build-content-index.ts --out docs/content/index.json
```

程序化调用示例：

```ts
import { runContentPipeline } from './src/core/pipeline.ts';

const { index, pairs, totalBytes } = await runContentPipeline('docs/content/raw', {
  limit: 10,            // 仅加载前 10 个文件
  corpusRootLabel: 'docs/content/raw',
});
console.log(index.count, index.classes, totalBytes, pairs.length);
```

每个 `index.documents[]` 条目包含 `id`、`filename`、`path`、`title`、`section`、`publisher`、`year`、`date`、`slug`、`status`、`contentClass`、`confidence`、`rules`、`links`、`hasInvisibleCharacters`、`bytes`、`sha256`。Front-matter 字段优先于文件名派生字段。

### 3. 校验与合规检查

- `validateCatalog(input)` / `validateContentIndex(input)`：校验格式版本、字段类型、稳定 ID 与 SHA-256 格式、唯一性、排序及计数一致性，失败抛出 `ValidationError`。
- `validateFrontMatter(input)`：校验 `schemas/content.schema.json` 定义的六个必填字段（`title`、`category`、`source`、`slug`、`date`、`status`），禁止额外字段、多行值与非法日历日期。
- `assessRisk({ title, body, links })`：输出封闭标签集合（`lottery-gambling`、`financial-promotion`、`guaranteed-return`、`mentor-solicitation`、`deposit-incentive`、`suspicious-link`）、`[0, 100]` 风险分与 `needsReview` 标志，用于敏感主题复核。

## 测试

测试使用 Node.js 内置 `node --test`，夹具位于 `tests/fixtures/`，不依赖 `docs/content/raw/` 或生成的 JSON 产物；需要修改文件的用例通过 `tests/helpers/temp-dir.ts` 在隔离临时目录中运行。

```bash
npm test                 # 运行 tests/unit/*.test.ts
npm run test:coverage    # 附带覆盖率报告
```

新增解析、分类、校验行为时，请在 `tests/unit/` 补充对应断言，并在必要时向 `tests/fixtures/` 添加确定性样本。

## 错误处理

所有可预期错误都是 `CatalogError` 的子类，携带稳定的 `code`、结构化 `context` 与可选 `detail`；`toDiagnosticLine()` 可输出 `[CODE] message (key=value ...)` 单行诊断。`src/utils/logging/index.ts` 提供 `createLogger` 与 `withErrorLogging`，仅向 stderr 写入，stdout 保留给 CLI 结果。

- 缺失语料目录抛出 `DocumentNotFoundError`（`DOCUMENT_NOT_FOUND`）；缺失清单文件抛出 `CatalogError`（`CATALOG_NOT_FOUND`）
- 路径越界抛出 `CatalogError`（`PATH_ESCAPE`），非法路径段抛出 `UnsafePathSegmentError`（`UNSAFE_PATH_SEGMENT`）
- 非法 JSON 抛出 `CatalogError`（`INVALID_JSON`），未知 CLI 参数抛出 `INVALID_ARGUMENT`
- 清单或 front-matter 结构/字段类型不匹配抛出 `ValidationError`
- 重复路径按 `conflictPolicy`（`first-wins` / `last-wins` / `error`）处理，默认 `first-wins`
- CLI 失败时输出 `[CODE] message` 到 stderr 并设置非零退出码

## 故障排查

| 现象 | 原因 | 处理方式 |
| --- | --- | --- |
| `node` 无法直接运行 `.ts` | Node.js 版本低于 22 | 升级到 Node.js >= 22.0.0（`node --version` 确认） |
| `[DOCUMENT_NOT_FOUND] Document does not exist: ...raw` | `--root` 指向不存在的目录或工作目录不对 | 在仓库根目录运行，或传入正确的 `--root` 绝对路径 |
| `[CATALOG_NOT_FOUND] Catalog manifest does not exist: ...` | `loadCatalog` 的文件路径错误 | 检查 `--out` 路径或清单文件是否存在，使用 `npm run catalog:build` 重新生成 |
| `[INVALID_JSON] Failed to parse catalog JSON` | 清单被手动编辑或写入中断 | 不要手改 JSON，重新运行 `npm run catalog:build` 与 `npm run catalog:verify` |
| `[VALIDATION_ERROR] Unsupported catalog schemaVersion: 1` | 使用 v2 代码读取旧版 v1 基线文件 | 运行 `npm run catalog:build` 升级为 v2；如需保留旧基线请先备份 |
| `[VALIDATION_ERROR] Expected a .md filename` / `Filename must not contain path separators` | 文件名不是 `.md` basename 或含 `/`、`\`、`\0` | 使用纯 `.md` 文件名，路径通过 `--root` 或 `corpusRelativeDir` 指定 |
| `[PATH_ESCAPE] Path escapes corpus root` | 相对路径包含 `..` 或解析后越出语料根目录 | 仅使用语料根目录内的相对路径，检查 `include` 与 `--root` |
| `[UNSAFE_PATH_SEGMENT]` | 路径段含 `.`、`..`、分隔符或控制字符 | 清理路径段后再传入 |
| `[VALIDATION_ERROR] Duplicate document path ...` / `Duplicate document id` | 语料出现重复路径或稳定 ID 冲突 | 检查输入文件；或显式设置 `conflictPolicy: 'last-wins'` / `'error'` 审查冲突 |
| `[VALIDATION_ERROR] Unterminated front-matter block` / `Unknown front-matter field` | 文档头部 `---` 块未闭合、含未知字段或非法日期 | 对照 `docs/CONTENT_GUIDELINES.md` 修正六字段 front-matter |
| `[VALIDATION_ERROR] Document body exceeds 1000000 characters` | 单篇正文超过 `maxBodyLength` | 处理异常大文件，或在 `ParseOptions` 中显式提高上限 |
| `[INVALID_ARGUMENT] Unknown argument` / `Missing value for` | CLI 参数拼写错误或选项缺值 | 运行 `node scripts/build-catalog.ts --help` 或 `node scripts/build-content-index.ts --help` |
| 单元测试失败：`full-width section separators` 或 `test harness fixtures` | `tests/fixtures/manifest-valid.json` 的 `title` 与当前 `normalizeChineseTitle` 输出不一致 | 检查 `src/utils/filename-parser/` 与夹具是否同步，使用 `npm run catalog:verify` 校验流水线 |

## 延伸阅读

- [架构说明](docs/ARCHITECTURE.md) — 分层结构、两条流水线、标识符与错误模型
- [API 参考](docs/API.md) — 模块导出与 CLI 参数
- [内容贡献指南](docs/CONTENT_GUIDELINES.md) — 命名、编码、front-matter、分类与复核规范
- [测试夹具说明](tests/fixtures/README.md) — 单元测试输入约定
