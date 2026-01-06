# CODEOWNERS 自动分配 Reviewer 工具设计文档

## 背景与目标

### 业务背景
本地部署的 GitLab 社区版无法使用 CODEOWNERS 功能（该功能仅在付费订阅计划中提供）。为了实现类似功能，需要自行开发一个工具，通过解析 CODEOWNERS 文件并结合 GitLab API，自动为 Merge Request 添加对应的 Reviewer。

### 核心目标
- 以文件为维度为项目划分责任田
- 根据 CODEOWNERS 文件和 MR 中修改的文件，自动为 MR 添加相应的 Reviewer
- 工具设计为本地可执行，仅需要一个具备足够权限的 GitLab Token
- 用户可根据自身需求将工具集成到 webhook 服务器或 CI/CD 环境中

### 设计原则
- 轻量化：无需额外服务器资源，本地即可运行
- 灵活性：支持定时执行或按需手动执行
- 兼容性：遵循 GitHub CODEOWNERS 文件格式规范
- 可扩展性：用户标识支持多种方式

## 功能范围

### 核心功能
1. 解析 CODEOWNERS 文件，提取文件路径模式与责任人映射关系
2. 通过 GitLab API 获取指定项目中的 Merge Request 列表
3. 获取每个 MR 涉及的文件变更列表
4. 根据 CODEOWNERS 规则匹配文件变更，确定需要添加的 Reviewer
5. 通过 GitLab API 为 MR 添加 Reviewer

### 功能边界
- 本工具仅负责添加 Reviewer，不涉及审批流程控制
- 不监听 GitLab 事件，需外部触发执行
- 不处理 CODEOWNERS 文件变更通知

## CODEOWNERS 文件规范

### 文件位置
CODEOWNERS 文件路径由用户通过命令行参数或配置文件指定，工具不负责查找或推断文件位置。

### 文件格式规范

#### 基本语法
遵循 GitHub CODEOWNERS 文件格式规范：
- 每行定义一个规则：`<文件模式> <责任人1> <责任人2> ...`
- 以 `#` 开头的行为注释
- 空行被忽略
- 支持行内注释（`#` 后的内容）

#### 文件模式匹配规则
采用类似 gitignore 的模式匹配语法：
- `*`：匹配任意字符（不包括 `/`）
- `**`：匹配任意路径
- `/` 开头：从仓库根目录开始匹配
- `/` 结尾：匹配目录及其所有子内容
- 路径区分大小写

#### 匹配优先级规则
遵循 GitHub CODEOWNERS 规则：
- 当多个模式匹配同一文件时，**最后一条匹配规则的责任人将覆盖之前的规则**
- 规则从上到下顺序评估
- 建议将通用规则放在文件开头，特定规则放在后面

#### 用户标识格式
仅支持一种用户标识方式：

| 标识方式 | 格式 | 示例 | 说明 |
|---------|------|------|------|
| Username+邮箱组合 | `username-email@domain.com` | `zhangsan-zhangsan@example.com` | 使用横杠连接用户名和邮箱，兼具可读性和唯一性，横杠前为 GitLab username，横杠后为邮箱地址 |

#### CODEOWNERS 文件示例

```
# 全局默认责任人
* globalowner1-global1@example.com globalowner2-global2@example.com

# 前端代码责任人
*.js frontenddev-frontend@example.com
*.vue frontenddev-frontend@example.com
*.css zhangsan-zhangsan@example.com

# 后端代码责任人
*.java backendowner-backend@example.com
*.go lisi-lisi@example.com

# 特定目录责任人
/docs/ docwriter-doc@example.com
/config/ devops-devops@example.com

# 多级路径匹配
**/tests/ qateam-qa@example.com

# 多个责任人
/scripts/ devops1-devops1@example.com devops2-devops2@example.com

# 覆盖规则示例：api 目录由通用后端责任人负责
/src/backend/ backendowner-backend@example.com
# 但 api 子目录由专门的 API 团队负责（此规则优先级更高）
/src/backend/api/ apiteam-api@example.com
```

### 文件约束
- 文件大小限制：建议不超过 3 MB
- 语法错误行将被跳踪（记录警告日志）
- 无效用户标识将被跳过（记录警告日志）

## 系统架构设计

### 整体架构

系统采用单机命令行工具架构，主要包含以下模块：

```mermaid
graph TB
    CLI[命令行入口] --> Config[配置管理模块]
    CLI --> Executor[执行协调器]
    
    Executor --> Parser[CODEOWNERS解析器]
    Executor --> GitLabClient[GitLab API客户端]
    Executor --> Matcher[文件匹配引擎]
    Executor --> Assigner[Reviewer分配器]
    
    Parser --> RuleParser[规则解析器]
    
    GitLabClient --> MRFetcher[MR获取器]
    GitLabClient --> ChangesFetcher[变更文件获取器]
    GitLabClient --> ReviewerManager[Reviewer管理器]
    
    Matcher --> PatternMatcher[模式匹配器]
    Matcher --> UserResolver[用户标识解析器]
    
    Config --> Logger[日志模块]
    Executor --> Logger
```

### 模块职责说明

#### 命令行入口模块
- 解析命令行参数
- 初始化配置
- 启动执行协调器
- 处理执行结果并输出

#### 配置管理模块
负责管理工具的运行配置，包括：
- GitLab 服务器地址
- GitLab Token
- 项目标识（项目 ID 或项目路径）
- CODEOWNERS 文件目标分支
- MR 状态过滤条件
- 并发执行参数
- 日志级别

#### CODEOWNERS 解析器
负责读取并解析 CODEOWNERS 文件：
- 读取指定路径的 CODEOWNERS 文件
- 解析文件内容，提取规则
- 验证规则语法
- 构建规则集合数据结构

#### GitLab API 客户端
封装与 GitLab API 的交互：
- 获取项目信息
- 获取指定状态的 MR 列表
- 获取 MR 的文件变更列表
- 添加 Reviewer 到 MR
- 获取用户信息（用于验证用户标识）

#### 文件匹配引擎
负责匹配文件路径与 CODEOWNERS 规则：
- 实现 glob 模式匹配算法
- 处理路径规范化
- 应用最后匹配优先规则
- 返回匹配的责任人列表

#### 用户标识解析器
负责将 CODEOWNERS 中的用户标识转换为 GitLab 用户：
- 解析 username-email 格式的用户标识
- 分离 username 和 email 部分
- 通过 GitLab API 查询用户信息（优先使用 username，email 作为验证）
- 缓存用户查询结果
- 处理无效用户标识

#### Reviewer 分配器
负责将确定的责任人添加为 MR 的 Reviewer：
- 获取 MR 当前的 Reviewer 列表
- 计算需要新增的 Reviewer
- 批量添加 Reviewer
- 处理添加失败的情况

#### 执行协调器
协调各模块完成整体流程：
- 控制执行流程
- 处理异常情况
- 收集执行统计信息
- 输出执行报告

#### 日志模块
统一的日志记录：
- 支持多级别日志
- 记录关键操作和错误
- 便于问题排查

## 核心流程设计

### 主流程

```mermaid
flowchart TD
    Start([开始]) --> LoadConfig[加载配置]
    LoadConfig --> ValidateConfig{配置有效?}
    ValidateConfig -->|否| Error1[输出错误信息]
    Error1 --> End([结束])
    
    ValidateConfig -->|是| ValidateCODEOWNERS{CODEOWNERS文件存在?}
    ValidateCODEOWNERS -->|否| Error1
    ValidateCODEOWNERS -->|是| InitGitLabClient[初始化GitLab客户端]
    InitGitLabClient --> ParseCODEOWNERS[解析CODEOWNERS]
    ParseCODEOWNERS --> ValidateRules{规则有效?}
    
    ValidateRules -->|否| Error2[输出错误信息]
    Error2 --> End
    
    ValidateRules -->|是| FetchMRList[获取MR列表]
    FetchMRList --> HasMR{有待处理MR?}
    
    HasMR -->|否| NoMR[输出无待处理MR]
    NoMR --> End
    
    HasMR -->|是| LoopMR[遍历每个MR]
    LoopMR --> GetChanges[获取MR变更文件]
    GetChanges --> MatchFiles[匹配文件与规则]
    MatchFiles --> ResolveUsers[解析用户标识]
    ResolveUsers --> HasReviewers{有需添加的Reviewer?}
    
    HasReviewers -->|否| NextMR{还有MR?}
    HasReviewers -->|是| AddReviewers[添加Reviewer]
    AddReviewers --> LogResult[记录处理结果]
    LogResult --> NextMR
    
    NextMR -->|是| LoopMR
    NextMR -->|否| OutputReport[输出执行报告]
    OutputReport --> End
```

### CODEOWNERS 解析流程

```mermaid
flowchart TD
    Start([开始]) --> ReadContent[读取指定路径的文件内容]
    ReadContent --> ReadSuccess{读取成功?}
    
    ReadSuccess -->|否| Error[返回错误]
    Error --> End([结束])
    
    ReadSuccess -->|是| SplitLines[按行分割]

    SplitLines --> InitRules[初始化规则列表]
    InitRules --> LoopLines[遍历每行]
    
    LoopLines --> IsEmpty{空行?}
    IsEmpty -->|是| NextLine{还有行?}
    IsEmpty -->|否| IsComment{注释行?}
    
    IsComment -->|是| NextLine
    IsComment -->|否| RemoveInlineComment[移除行内注释]
    RemoveInlineComment --> ParseLine[解析行内容]
    ParseLine --> SplitTokens[分割为词素]
    SplitTokens --> ExtractPattern[提取文件模式]
    ExtractPattern --> ExtractOwners[提取责任人列表]
    ExtractOwners --> ValidateSyntax{语法有效?}
    
    ValidateSyntax -->|否| LogWarning[记录警告]
    LogWarning --> NextLine
    
    ValidateSyntax -->|是| CreateRule[创建规则对象]
    CreateRule --> AddToList[添加到规则列表]
    AddToList --> NextLine
    
    NextLine -->|是| LoopLines
    NextLine -->|否| ReturnRules[返回规则列表]
    ReturnRules --> End
```

### 文件匹配与 Reviewer 确定流程

```mermaid
flowchart TD
    Start([开始]) --> InputFiles[输入: 变更文件列表, 规则列表]
    InputFiles --> InitOwnerMap[初始化文件-责任人映射]
    InitOwnerMap --> LoopFiles[遍历每个变更文件]
    
    LoopFiles --> NormalizePath[规范化文件路径]
    NormalizePath --> InitFileOwner[初始化该文件的责任人为空]
    InitFileOwner --> LoopRules[遍历所有规则]
    
    LoopRules --> MatchPattern{模式匹配?}
    MatchPattern -->|否| NextRule{还有规则?}
    MatchPattern -->|是| UpdateOwner[更新该文件的责任人]
    UpdateOwner --> NextRule
    
    NextRule -->|是| LoopRules
    NextRule -->|否| NextFile{还有文件?}
    
    NextFile -->|是| LoopFiles
    NextFile -->|否| MergeOwners[合并所有文件的责任人]
    MergeOwners --> DeduplicateOwners[去重]
    DeduplicateOwners --> ResolveUsers[解析用户标识]
    
    ResolveUsers --> LoopOwners[遍历每个责任人标识]
    LoopOwners --> CheckCache{缓存中存在?}
    
    CheckCache -->|是| GetFromCache[从缓存获取]
    GetFromCache --> AddToResult[添加到结果列表]
    
    CheckCache -->|否| ParseIdentifier[解析username-email格式]
    ParseIdentifier --> ParseSuccess{解析成功?}
    ParseSuccess -->|否| LogWarning
    ParseSuccess -->|是| ExtractParts[分离username和email]
    ExtractParts --> QueryGitLab[查询GitLab API]
    QueryGitLab --> UserFound{找到用户?}
    
    UserFound -->|是| CacheUser[缓存用户信息]
    CacheUser --> AddToResult
    
    UserFound -->|否| LogWarning[记录警告]
    LogWarning --> NextOwner{还有责任人?}
    
    AddToResult --> NextOwner
    NextOwner -->|是| LoopOwners
    NextOwner -->|否| ReturnReviewers[返回Reviewer列表]
    ReturnReviewers --> End([结束])
```

### 模式匹配算法

```mermaid
flowchart TD
    Start([开始匹配]) --> Input[输入: 文件路径, 模式]
    Input --> CheckRoot{模式以/开头?}
    
    CheckRoot -->|是| RootMatch[从根路径匹配]
    CheckRoot -->|否| AnyMatch[任意位置匹配]
    
    RootMatch --> ProcessPattern[处理模式]
    AnyMatch --> ProcessPattern
    
    ProcessPattern --> HasDoubleGlob{包含**?}
    HasDoubleGlob -->|是| MultiLevelMatch[多级路径匹配]
    HasDoubleGlob -->|否| SingleLevelMatch[单级匹配]
    
    MultiLevelMatch --> ApplyMatch[应用匹配逻辑]
    SingleLevelMatch --> ApplyMatch
    
    ApplyMatch --> IsDir{模式以/结尾?}
    IsDir -->|是| DirMatch[匹配目录及子内容]
    IsDir -->|否| FileMatch[匹配文件]
    
    DirMatch --> CaseSensitive[大小写敏感比较]
    FileMatch --> CaseSensitive
    
    CaseSensitive --> Result{匹配成功?}
    Result -->|是| ReturnTrue[返回匹配]
    Result -->|否| ReturnFalse[返回不匹配]
    
    ReturnTrue --> End([结束])
    ReturnFalse --> End
```

## 数据模型设计

### CODEOWNERS 规则模型

| 字段名称 | 类型 | 说明 |
|---------|------|------|
| pattern | 字符串 | 文件路径匹配模式 |
| owners | 字符串列表 | 责任人标识列表 |
| lineNumber | 整数 | 规则在文件中的行号（用于错误报告） |
| isRootPattern | 布尔值 | 是否为根路径模式（以 / 开头） |
| isDirectoryPattern | 布尔值 | 是否为目录模式（以 / 结尾） |
| hasDoubleGlob | 布尔值 | 是否包含 `**` 模式 |

### MR 处理记录模型

| 字段名称 | 类型 | 说明 |
|---------|------|------|
| mrId | 整数 | MR 的 ID |
| mrIid | 整数 | MR 的项目内部 ID |
| mrTitle | 字符串 | MR 标题 |
| mrUrl | 字符串 | MR 链接 |
| changedFiles | 字符串列表 | 变更的文件列表 |
| matchedOwners | 用户标识列表 | 匹配到的责任人 |
| resolvedReviewers | 用户对象列表 | 成功解析的 Reviewer |
| existingReviewers | 用户对象列表 | MR 已有的 Reviewer |
| addedReviewers | 用户对象列表 | 本次新增的 Reviewer |
| failedReviewers | 失败记录列表 | 添加失败的 Reviewer 及原因 |
| processStatus | 枚举 | 处理状态（成功/部分成功/失败/跳过） |
| errorMessage | 字符串 | 错误信息（如有） |

### 用户解析缓存模型

| 字段名称 | 类型 | 说明 |
|---------|------|------|
| identifier | 字符串 | 用户标识（username-email 格式） |
| username | 字符串 | 解析出的 username 部分 |
| email | 字符串 | 解析出的 email 部分 |
| gitlabUserId | 整数 | GitLab 用户 ID |
| gitlabUsername | 字符串 | GitLab 用户名 |
| cacheTime | 时间戳 | 缓存时间 |

### 执行报告模型

| 字段名称 | 类型 | 说明 |
|---------|------|------|
| executionTime | 时间戳 | 执行时间 |
| projectId | 整数 | 项目 ID |
| projectPath | 字符串 | 项目路径 |
| codeownersFile | 字符串 | 使用的 CODEOWNERS 文件路径 |
| totalRules | 整数 | 解析的规则总数 |
| totalMRs | 整数 | 处理的 MR 总数 |
| successfulMRs | 整数 | 成功处理的 MR 数 |
| partialSuccessMRs | 整数 | 部分成功的 MR 数 |
| failedMRs | 整数 | 失败的 MR 数 |
| skippedMRs | 整数 | 跳过的 MR 数 |
| totalReviewersAdded | 整数 | 总共添加的 Reviewer 数 |
| mrRecords | MR处理记录列表 | 每个 MR 的详细处理记录 |
| warnings | 字符串列表 | 执行过程中的警告信息 |
| errors | 字符串列表 | 执行过程中的错误信息 |

## 配置设计

### 配置来源优先级
配置支持多种来源，优先级从高到低：
1. 命令行参数
2. 环境变量
3. 配置文件
4. 默认值

### 配置项说明

| 配置项 | 类型 | 必填 | 默认值 | 说明 |
|-------|------|------|--------|------|
| gitlabUrl | 字符串 | 是 | 无 | GitLab 服务器地址 |
| gitlabToken | 字符串 | 是 | 无 | GitLab Personal Access Token |
| projectId | 字符串 | 是 | 无 | 项目 ID 或项目路径（如 `group/project`） |
| codeownersFile | 字符串 | 是 | 无 | CODEOWNERS 文件路径（本地文件路径或仓库内路径） |
| mrState | 枚举 | 否 | opened | MR 状态过滤（opened/merged/closed/all） |
| mrLabels | 字符串列表 | 否 | 空 | 按标签过滤 MR |
| dryRun | 布尔值 | 否 | false | 试运行模式（不实际添加 Reviewer） |
| concurrency | 整数 | 否 | 5 | 并发处理 MR 的数量 |
| logLevel | 枚举 | 否 | info | 日志级别（debug/info/warn/error） |
| outputFormat | 枚举 | 否 | text | 报告输出格式（text/json） |
| cacheExpiration | 整数 | 否 | 3600 | 用户缓存过期时间（秒） |

### 配置文件示例

配置文件格式采用 TOML：

```
[gitlab]
url = "https://gitlab.example.com"
token = "${GITLAB_TOKEN}"

[project]
id = "group/my-project"

[codeowners]
file = "/path/to/CODEOWNERS"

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

## GitLab API 交互设计

### 所需 API 权限
GitLab Token 需要具备以下权限：
- `api`：完整 API 访问权限
- 或者更细粒度的：`read_api`（读取）+ `write_repository`（写入 MR Reviewer）

### 主要 API 端点

| API 端点 | 方法 | 用途 |
|---------|------|------|
| `/api/v4/projects/:id` | GET | 获取项目信息 |
| `/api/v4/projects/:id/merge_requests` | GET | 获取 MR 列表 |
| `/api/v4/projects/:id/merge_requests/:mr_iid/changes` | GET | 获取 MR 的文件变更 |
| `/api/v4/projects/:id/merge_requests/:mr_iid/reviewers` | GET | 获取 MR 当前的 Reviewer |
| `/api/v4/projects/:id/merge_requests/:mr_iid/reviewers` | PUT | 更新 MR 的 Reviewer |
| `/api/v4/users` | GET | 根据用户名查询用户 |

### API 调用策略

#### 错误处理
- API 调用失败时记录详细错误信息
- 对于临时性错误（如网络超时、限流），支持重试机制
- 重试策略：指数退避，最多重试 3 次

#### 限流处理
- 监控 API 响应头中的限流信息（`RateLimit-Remaining`）
- 当接近限流阈值时，主动降低请求速率
- 触发限流后，等待重置时间后继续执行

#### 批量操作
- 获取 MR 列表时使用分页，每页默认 50 条
- 并发处理多个 MR，但控制并发数避免过载

## 异常处理策略

### 异常分类与处理

| 异常类型 | 处理策略 | 对执行的影响 |
|---------|---------|-------------|
| 配置缺失或无效 | 立即终止，输出错误提示 | 不执行任何操作 |
| CODEOWNERS 文件路径未指定 | 立即终止，输出错误提示 | 不执行任何操作 |
| CODEOWNERS 文件不存在或无法读取 | 立即终止，输出错误提示 | 不执行任何操作 |
| GitLab 连接失败 | 立即终止，输出错误提示 | 不执行任何操作 |
| CODEOWNERS 语法错误行 | 记录警告，跳过该行，继续解析 | 不影响其他规则 |
| 无效用户标识格式 | 记录警告，跳过该用户，继续处理其他用户 | 该 MR 部分成功 |
| 用户标识在 GitLab 中不存在 | 记录警告，跳过该用户，继续处理其他用户 | 该 MR 部分成功 |
| 获取 MR 列表失败 | 重试，超过重试次数后终止 | 不处理任何 MR |
| 获取单个 MR 变更失败 | 记录错误，跳过该 MR，继续处理下一个 | 该 MR 失败，不影响其他 MR |
| 添加 Reviewer 失败 | 记录错误，继续处理下一个 MR | 该 MR 失败，不影响其他 MR |
| GitLab API 限流 | 等待限流重置后继续 | 暂停执行，恢复后继续 |

### 日志记录要求

#### 日志级别定义
- **DEBUG**：详细的调试信息（如每个文件的匹配过程）
- **INFO**：关键操作信息（如开始处理 MR、成功添加 Reviewer）
- **WARN**：警告信息（如无效用户、语法错误行）
- **ERROR**：错误信息（如 API 调用失败、MR 处理失败）

#### 必须记录的信息
- 每次执行的开始和结束时间
- 使用的配置参数
- 找到的 CODEOWNERS 文件路径
- 解析的规则数量
- 处理的 MR 数量
- 每个 MR 的处理结果（成功/失败/跳过）
- 所有警告和错误信息

## 执行报告设计

### 控制台输出（文本格式）

执行完成后，在控制台输出简洁的执行报告，仅使用 ASCII 字符：

```
=== CODEOWNERS Auto-Assign Execution Report ===

Execution Time: 2025-01-15 14:30:00
Project: group/my-project (ID: 123)
CODEOWNERS: /path/to/CODEOWNERS (25 rules)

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

### JSON 格式输出

当配置 `outputFormat: json` 时，输出结构化的 JSON 格式报告，便于程序化处理和集成到其他系统。

JSON 输出包含完整的执行报告模型数据。

## 安全性考虑

### Token 安全
- Token 不应硬编码在代码或配置文件中
- 推荐通过环境变量传递 Token
- 配置文件中支持环境变量引用语法（如 `${GITLAB_TOKEN}`）
- 日志中不输出 Token 信息

### 权限最小化
- Token 仅需 `api` 或 `read_api` + `write_repository` 权限
- 不需要管理员权限
- 仅对指定项目有效

### 操作审计
- 所有添加 Reviewer 的操作都会在 GitLab 中留下审计日志
- 工具本身记录所有操作日志，便于追溯



## 技术选型

### 开发语言
TypeScript：提供类型安全，便于维护和重构

### 运行时
- **默认运行时**：Node.js
- **兼容运行时**：用户可自行选择 Deno 或 Bun 等其他 JavaScript 运行时

### 包管理器
- **开发环境**：使用 pnpm 进行依赖管理和脚本执行
- **发布**：发布到 npm registry，用户可使用 npm、pnpm、yarn 等任意包管理器安装

### 关键依赖库

#### 核心依赖
- HTTP 客户端：`axios`
- GitLab API 客户端：`@gitbeaker/rest`
- 命令行解析：`commander`
- 配置管理：`@iarna/toml`（解析 TOML）或 `smol-toml`
- 日志：`winston` 或 `pino`
- 模式匹配：`minimatch` 或 `picomatch`
- 环境变量处理：`dotenv`

#### 开发依赖
- TypeScript 编译器：`typescript`
- 类型定义：`@types/node`
- 代码规范：`eslint` + `@typescript-eslint`
- 代码格式化：`prettier`
- 测试框架：`jest` 或 `vitest`
- 打包工具：`tsup` 或 `esbuild`

## 测试策略

### 单元测试重点
- CODEOWNERS 解析逻辑
- 文件模式匹配算法
- 用户标识解析逻辑
- 配置加载和验证

### 集成测试重点
- 与 GitLab API 的交互
- 完整的执行流程
- 异常场景处理

### 测试数据准备
- 准备多种格式的 CODEOWNERS 示例文件
- 准备 GitLab API 的 Mock 响应
- 准备边界情况和异常情况的测试用例

### 测试覆盖率目标
- 核心逻辑模块：至少 80% 代码覆盖率
- 关键路径：100% 覆盖

## 部署与使用

### 交付形式
- 使用 pnpm 进行开发和构建
- 打包为 npm 包，发布至 npm registry
- 用户通过 npm、pnpm、yarn 等包管理器安装使用
- 支持通过 npx 或 pnpm dlx 直接运行
- 不提供 Docker 镜像
- 不编译为单个可执行文件

### 使用示例

#### 基本用法
```
命令示例：
codeowners-assign --gitlab-url https://gitlab.example.com \
                  --gitlab-token $GITLAB_TOKEN \
                  --project group/my-project \
                  --codeowners-file /path/to/CODEOWNERS
```

#### 试运行模式
```
命令示例：
codeowners-assign --gitlab-url https://gitlab.example.com \
                  --gitlab-token $GITLAB_TOKEN \
                  --project group/my-project \
                  --codeowners-file /path/to/CODEOWNERS \
                  --dry-run
```

#### 使用配置文件
```
命令示例：
codeowners-assign --config config.toml
```

#### 过滤特定状态的 MR
```
命令示例：
codeowners-assign --config config.toml \
                  --mr-state opened \
                  --mr-labels needs-review,urgent
```

#### JSON 格式输出
```
命令示例：
codeowners-assign --config config.toml \
                  --output-format json > report.json
```

#### 使用 npx 直接运行
```
命令示例：
npx codeowners-auto-assign --gitlab-url https://gitlab.example.com \
                           --gitlab-token $GITLAB_TOKEN \
                           --project group/my-project \
                           --codeowners-file /path/to/CODEOWNERS
```

#### 使用 pnpm dlx 直接运行
```
命令示例：
pnpm dlx codeowners-auto-assign --gitlab-url https://gitlab.example.com \
                                --gitlab-token $GITLAB_TOKEN \
                                --project group/my-project \
                                --codeowners-file /path/to/CODEOWNERS
```

#### 全局安装后使用
```
安装：
pnpm add -g codeowners-auto-assign

运行：
codeowners-assign --config config.toml
```



## 性能考虑

### 性能优化策略

#### 用户信息缓存
- 缓存已解析的用户信息，避免重复 API 查询
- 缓存有效期可配置（默认 1 小时）
- 支持内存缓存

#### 并发处理
- 并发处理多个 MR，提升整体执行效率
- 并发数可配置，避免过载
- 控制 API 调用频率，避免触发限流

#### 增量处理（未来增强）
- 记录上次执行时间
- 只处理新创建或更新的 MR
- 减少不必要的 API 调用

### 性能指标估算

假设场景：
- 项目有 100 个打开的 MR
- CODEOWNERS 文件有 50 条规则
- 平均每个 MR 修改 10 个文件
- 并发数为 5

预估执行时间：
- CODEOWNERS 解析：< 1 秒
- 获取 MR 列表：1-2 秒
- 处理所有 MR（并发）：20-40 秒
- 总计：约 30-50 秒

## 风险与限制

### 已知限制
- 仅支持 `username-email` 格式的用户标识，不支持其他格式
- 不支持 CODEOWNERS 文件中的团队（Team）标识
- CODEOWNERS 文件路径必须由用户明确指定，工具不自动查找
- 依赖 GitLab API，可能受 API 变更影响
- 不处理 MR 审批流程，仅添加 Reviewer

### 潜在风险

#### GitLab API 限流
- 风险：高频执行可能触发限流
- 缓解：控制并发数、支持重试、监控限流状态

#### 权限不足
- 风险：Token 权限不足导致操作失败
- 缓解：在执行前验证 Token 权限、提供明确的错误提示

#### CODEOWNERS 文件冲突
- 风险：多人同时修改 CODEOWNERS 文件可能导致冲突
- 缓解：这是仓库管理问题，不在本工具范围内

#### 用户标识歧义
- 风险：username 和 email 可能不匹配同一用户
- 缓解：优先使用 username 查询用户，将 email 作为辅助验证信息，记录不匹配的情况

## 成功标准

### 功能完整性
- 能够正确解析 GitHub 格式的 CODEOWNERS 文件
- 能够准确匹配文件路径与规则
- 能够成功为 MR 添加 Reviewer
- 支持配置的灵活性

### 可靠性
- 异常情况下不崩溃，有明确的错误提示
- 部分失败不影响其他 MR 的处理
- 所有操作有详细日志记录

### 可用性
- 命令行界面简洁易用
- 配置方式灵活多样
- 文档清晰完整

### 性能
- 处理 100 个 MR 在 1 分钟内完成（网络正常情况下）
- API 调用次数尽可能少
- 支持并发处理提升效率
