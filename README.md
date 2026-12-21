# Awesome Astron Workflow

> A curated collection of Astron workflow examples and user cases for AI-powered applications

[![English](https://img.shields.io/badge/README-English-blue)](README.md) [![中文](https://img.shields.io/badge/README-%E4%B8%AD%E6%96%87-red)](README.zh-CN.md) [![Ask DeepWiki](https://deepwiki.com/badge.svg)](https://deepwiki.com/FenjuFu/Awesome-Astron-Workflow)

## 💬 Ask the Astron Assistant

Have a question about Astron Agent or Astron RPA — deployment, model access, troubleshooting, or how a workflow is built? Two ways to get an answer grounded in this project's knowledge:

| | Where | What it answers from |
| --- | --- | --- |
| 🟢 **Live AI Chat** | **[awesome-astron-workflow.dev/chat](https://awesome-astron-workflow.dev/chat)** | Answers **only** from the curated [`knowledge-base/`](knowledge-base) (FAQ + anonymized customer cases + cleaned community Q&A) plus official iFLYTEK/Astron docs. |
| 🤖 **Ask DeepWiki** | **[deepwiki.com/FenjuFu/Awesome-Astron-Workflow](https://deepwiki.com/FenjuFu/Awesome-Astron-Workflow)** | Indexes the **whole repository**, including [`knowledge-base/`](https://github.com/FenjuFu/Awesome-Astron-Workflow/tree/master/knowledge-base), and answers across all of it. |
| [ReMynd](https://remyndai.com) | - | Desktop app giving your computer local photographic memory for you and your AI agents; ReMynd Teams gives teams weekly reports on replaceable busywork and workflows. |

> 📚 **Knowledge base source:** [`knowledge-base/`](knowledge-base) is the desensitized corpus behind both. See [knowledge-base/README.md](knowledge-base/README.md) for layout and how it is compiled into the retrieval index. DeepWiki indexes this folder automatically as part of the repository — no extra configuration is needed for it to answer from these documents.

## 🚀 Live Demos & One-Click Deploy

> [!WARNING]
> **Zeabur will shut down completely by 2026-12-31** ([announcement](https://zeabur.com/blogs/zeabur-is-shutting-down)). Dedicated server renewals stop on 2026-12-01, and servers shut down on their individual expiration dates. Our community demos may go offline earlier when their server expires. Use the official SaaS, RepoCloud / Railway or the official Docker Compose files instead.

Use iFLYTEK's official SaaS for a stable environment, or deploy your own copy of the three iFLYTEK Astron open-source stacks. Existing Zeabur demo links remain at **[awesome-astron-workflow.dev/demo](https://awesome-astron-workflow.dev/demo)** while the demos are available; availability through the platform's final shutdown date is not guaranteed.

| Project | Official SaaS | RepoCloud | Railway | Docker Compose | Zeabur ⚠️ shutting down |
| --- | --- | --- | --- | --- | --- |
| [Astron Agent](https://github.com/iflytek/astron-agent) | [agent.xfyun.cn](https://agent.xfyun.cn/agentbuilder/home) | [Marketplace listing](https://repocloud.io/details/Astron%20Agent/) | — | [docker/astronAgent](https://github.com/iflytek/astron-agent/tree/main/docker/astronAgent) | [Template](https://zeabur.com/templates/H6KENX) |
| [Astron RPA](https://github.com/iflytek/astron-rpa) (server stack) | [iflyrpa.com](https://www.iflyrpa.com) → [Cowork](https://cowork.iflydigital.com/) | [AI deploy](https://repocloud.io/ai-deploy-template?owner=iflytek&repo=astron-rpa) | — | [docker](https://github.com/iflytek/astron-rpa/tree/main/docker) | [Template](https://zeabur.com/templates/CDW03E) |
| [SkillHub](https://github.com/iflytek/skillhub) | [skill.xfyun.cn](https://skill.xfyun.cn/) | [AI deploy](https://repocloud.io/ai-deploy-template?owner=iflytek&repo=skillhub) | [skillhub-registry](https://railway.com/deploy/skillhub-registry) (v0.2.22) · [skillhub](https://railway.com/deploy/skillhub) (v0.1.0) | [compose.release.yml](https://github.com/iflytek/skillhub#container-runtime) | [Template](https://zeabur.com/templates/KG76EW) |

- **Official SaaS:** iFLYTEK's hosted service. Sign in with your own iFLYTEK account. Accounts and data are separate from the open-source demos, and features may differ from the open-source version. The RPA SaaS (Xingchen RPA) is built around a desktop client and has been upgraded to Xingchen Cowork.
- **RepoCloud:** an AI agent deploys the GitHub repo to a VPS in about 5–15 minutes. Astron Agent has a marketplace listing. Astron RPA and SkillHub go through RepoCloud's generic AI deploy.
- **Railway:** community SkillHub templates. The v0.2.22 one includes the security scanner and needs the Hobby plan or higher.
- **Docker Compose:** the Compose files in each official repository. Run them on any server you control. Astron Agent needs about 8 GB RAM minimum.
- **Zeabur (shutting down):** legacy template links are retained for reference and may already be unavailable. If you deployed with them, back up your data and migrate before your server expires. Zeabur also disclosed a security incident on 2026-10-14, so rotate the passwords and API keys used in that deployment.
- The RepoCloud, Railway and Zeabur entries are third-party or community deploy entries, not official iFLYTEK releases. Change every default password and secret before real use. The Astron RPA stacks deploy the server only. Install the desktop client separately.

## Table of Contents

- [Live Demos & One-Click Deploy](#-live-demos--one-click-deploy)
- [Overview](#overview)
- [Use Cases & Workflows](#use-cases--workflows)
  - [Office Productivity](#office-productivity)
  - [Creative Writing](#creative-writing)
    - [3. Multi-Platform Content Writing](#3-multi-platform-content-writing)
    - [4. AI Podcast Generator](#4-ai-podcast-generator)
    - [8. Novel Image-Text Generator](#8-novel-image-text-generator)
    - [14. Poetic Image Generator](#14-poetic-image-generator)
    - [16. AI Radio Podcast Generator](#16-ai-radio-podcast-generator)
  - [Learning Assistant](#learning-assistant)
    - [5. AI Course Generator](#5-ai-course-generator)
    - [6. AI Paper Recommender](#6-ai-paper-recommender)
    - [7. AI English Essay Assistant](#7-ai-english-essay-assistant)
    - [10. AI English Writing Practice Assistant](#10-ai-english-writing-practice-assistant)
    - [15. History Knowledge QA Assistant](#15-history-knowledge-qa-assistant)
    - [20. KET Essay Assistant](#20-ket-essay-assistant)
  - [Coding & Programming](#coding--programming)
    - [34. Astron Agent × MemFlywheel Memory Workflow](#34-astron-agent--memflywheel-memory-workflow)
  - [Leisure & Entertainment](#leisure--entertainment)
    - [11. Travel Companion](#11-travel-companion)
    - [17. Drama Shortage Terminator](#17-drama-shortage-terminator)
    - [19. Network Novel Finder](#19-network-novel-finder)
  - [Health Partner](#health-partner)
    - [18. Dog Nutritionist](#18-dog-nutritionist)
    - [35. Astron for Good: OpenRare Clue Assistant](#35-astron-for-good-openrare-clue-assistant-application-concept)
    - [36. Astron for Good: PubMed Evidence Card](#36-astron-for-good-pubmed-evidence-card-application-concept)
- [Contributing](#contributing)
- [License](#license)

## Overview

Astron is a powerful workflow engine designed for building AI-driven applications. This repository collects real-world user cases and their corresponding workflow implementations to help developers understand how to build various AI applications with Astron.

Each case includes:
- A user case document (WeChat article)
- A complete workflow YAML file
- A summary of key features

## Use Cases & Workflows

### Office Productivity

#### 21. bks-AI

**Description:** An "AI for Everyone" comprehensive assistant workflow. It integrates a multi-intent recognition system to intelligently distinguish user needs (such as consultation, order queries, or casual chat), combines online search for systematic knowledge organization, and uses a specialized knowledge base to provide precise business Q&A services.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=weO_qGSQFI4&list=PLpSUIRpjMINCELDvnnHdVmPKEINljeluw&index=7&t=1s&pp=gAQBiAQBsAgC)
- **Workflow:** [bks-AI.yml](https://github.com/CoderWanFeng/AwesomeAstronAgent/blob/main/bks-AI.yml)

**Key Features:**
- **Smart Intent Routing**: Accurately identifies consultation, order queries, and casual chat scenarios
- **Deep Online Search**: Real-time retrieval of network information with structured summarization
- **Exclusive Knowledge Base**: Provides professional business answers related to Bks-AI
- **Multi-source Recall Fusion**: Combines search results, knowledge base, and LLM generation for responses

#### 1. AI Resume Assistant

**Description:** A smart resume optimization tool that helps job seekers create professional resumes with AI-driven suggestions and formatting.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/t18r62JYsx8P_1jV_5f1Mg)
- **Workflow:** [AI-Resume-Assistant.yml](https://github.com/justacoder99/AI-Resume-Assistant/blob/main/docker/astronAgent/AI-Resume-Assistant.yml)

**Key Features:**
- Resume content analysis and optimization
- AI-powered writing suggestions
- Professional formatting templates
- Industry-specific keyword recommendations
- Multi-format export support

#### 2. AI Translator

**Description:** An advanced translation tool that provides accurate, context-aware translations, supporting multiple languages and domains.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/ge52PHt_TQIkCcRl1m3B3w)
- **Workflow:** [aitranslator.yml](https://github.com/aying20/aitranslator/blob/main/workflow/aitranslator.yml)

**Key Features:**
- Multi-language translation support
- Context-aware translation engine
- Domain-specific translation modes
- Batch translation capability
- Translation quality evaluation

#### 9. Knowledge Note Cards Organizer

**Description:** An agent that turns scattered learning notes or work records into structured knowledge cards. Users simply input raw notes, and the agent automatically parses, refines key points, and generates readable knowledge cards for easy review and recall.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/b0jgNvVPI3zz3A8jWRH0LA)
- **Workflow:** [`knowledge-cards.yml`](https://github.com/fanan-uyun/Knowledge-Note-Cards/blob/main/docker/astronAgent/knowledge-cards.yml)

**Key Features:**
- Auto-parse raw note text
- AI restructuring and key-point extraction
- Generate structured knowledge cards
- Customizable card templates
- Export in multiple formats

#### 12. WeChat Article Summary

**Description:** A content summarization tool that extracts and condenses articles from WeChat Official Accounts into concise summaries using the DeepSeek model.

- **User Case:**
- **Workflow:** [default.yml](https://github.com/user-attachments/files/24495795/default.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Extract content from URLs
- AI-powered summarization (DeepSeek-V3.2)
- Concise output (~350 words)
- Markdown format support

#### 13. Smart Resume Optimizer

**Description:** An advanced resume analysis and job search assistance system supporting PDF resume OCR parsing, intelligent assessment, and job recommendations.

- **User Case:** [Resume Intelligence add](https://github.com/iflytek/astron-agent/discussions/824)
- **Workflow:** [default.yml](https://github.com/user-attachments/files/24494434/default.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- PDF resume OCR parsing
- Multi-turn interaction for information completion
- Intelligent resume assessment and job recommendations
- Orchestration of multiple large models

#### 22. Docs Workflow

**Description:** An intelligent Q&A assistant designed to answer questions based on a specific documentation knowledge base. It acts as a dedicated assistant (e.g., for HR inquiries) providing accurate responses solely from the provided documents.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=n0gzapUwI3o)
- **Workflow:** [Docs Workfow.yml](https://github.com/beaucarnes/astronagent/blob/main/Docs%20Workfow.yml)

**Key Features:**
- **Knowledge Base Integration:** Retrieves information from a specific document repository
- **Role-Based Q&A:** Configured as a dedicated assistant (e.g., HR support)
- **Strict Context Adherence:** Answers based solely on provided documentation to ensure accuracy
- **Concise & Friendly:** Delivers clear, brief, and professional responses

#### 26. AI Research Assistant

**Description:** An open-source AI Research Assistant workflow for Astron Agent. It automates deep online research by breaking down topics, searching the web, scraping content, and compiling structured research reports with citations.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=UUMhR0MkCOc&list=PLpSUIRpjMINCELDvnnHdVmPKEINljeluw&index=26&t=944s&pp=iAQBsAgC)
- **Workflow:** [ai-research-assistant](https://github.com/moladata/ai-research-assistant)

**Key Features:**
- Automated research planning and execution
- Deep web search and content scraping
- Structured report generation with citations
- Multi-source information synthesis

#### 31. Hotel Management Digital Employee

**Description:** A digital employee for hotel management that provides intelligent room booking, inquiry, and customer service support to improve hotel operational efficiency.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=SbfZpXj9AXg&list=PLpSUIRpjMINCELDvnnHdVmPKEINljeluw&index=31&pp=iAQBsAgC)
- **Workflow:** [酒店管理数字员工.yml](https://github.com/tomatoes1208/hotelmanage)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Intelligent hotel room inquiry and booking
- Automated handling of common customer questions and service requests
- Enhances hotel front desk and customer service operations
- 24/7 digital employee service support

#### 32. Used Car Export Smart Customer Service

**Description:** A smart customer service workflow designed for the used car export business. It answers inquiries regarding car models, quotes, and export processes, providing professional business support.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=RRCwnfI-A8Y&list=PLpSUIRpjMINCELDvnnHdVmPKEINljeluw&index=32&pp=iAQBsAgC)
- **Workflow:** [二手车出口智能客服.yml](https://github.com/hack-feng/astron_used_car_workflow)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Intelligent inquiry for used car models and quotes
- Automated consultation on vehicle export processes and policies
- Multi-language interaction to support international customers
- Improves customer response efficiency for used car export business

#### 33. Teaching Plan Review Digital Employee

**Description:** A teaching plan review tool for instructional design scenarios. It supports submitting teaching plan titles, applicable grades, and content, and returns intelligent review results, improvement suggestions, and historical records.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=cxpO-M2fxtY&list=PLpSUIRpjMINCELDvnnHdVmPKEINljeluw&index=33&pp=iAQB0gcJCdkKAYcqIYzvsAgC)
- **Workflow:** [教案评审员.yml](https://github.com/BarryYin/Digital_Employee_for_Teaching_Plan_Review.git)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Intelligently parses teaching plan content and auto-generates review results
- Provides targeted improvement suggestions for instructional design
- Automatically records teaching plan review history for traceability
- Multi-dimensional evaluation combining applicable grades and subjects

### Creative Writing

#### 3. Multi-Platform Content Writing

**Description:** A comprehensive content creation tool that generates platform-specific content optimized for different social media and publishing channels.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/fVZJYtXTiPKMku_1ycOBpg)
- **Workflow:** [Multi-platform content writing.yml](https://github.com/binggandata/ai_resource/blob/main/%E5%A4%9A%E5%B9%B3%E5%8F%B0%E5%86%85%E5%AE%B9%E5%86%99%E4%BD%9C.yml)

**Key Features:**
- Platform-specific content generation
- Multi-format content support
- SEO optimization
- Scheduling and publishing
- Analytics and performance tracking

#### 4. AI Podcast Generator

**Description:** An automated podcast creation tool that converts text into engaging audio experiences with natural speech synthesis and audio editing.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/QKp2nTKGl0m8JTytc-0ibA)
- **Workflow:** [AI Podcast.yml](https://github.com/itwanger/PaiAgent/commit/7a4cf59d3e5302ffecdb95717c937afb2befa51a#diff-0c1529cd9f3a6d94ca74f4a60d460410f92c9c28278a980dbb4ad513cfefc913)

**Key Features:**
- Text-to-speech conversion
- Natural speech synthesis
- Audio editing and enhancement
- Multi-speaker support
- Podcast distribution integrations

#### 8. Novel Image-Text Generator

**Description:** Enter a novel title and automatically generate a complete article with accompanying images. Built with Astron’s block-style workflow composition, you can create an agent in one click, enable web access, image generation, and code capabilities in advanced settings, and publish to the Agent Plaza for reuse.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/F4Uz30jw5Uo2WQSe-tO3xg)
- **Workflow:** [小说图文生成.yml](https://github.com/XiongFeng1997/AI-Novel-Generation/blob/main/docker/astronAgent/%E5%B0%8F%E8%AF%B4%E5%9B%BE%E6%96%87%E7%94%9F%E6%88%90.yml)

**Key Features:**
- One-input novel title → full image-rich article
- Prompt-based agent creation with auto-completion
- Advanced config: web access / image gen / code tools
- Visual block-based workflow authoring
- Publishable to Agent Plaza for convenient reuse

#### 14. Poetic Image Generator

**Description:** Transforms poetic verses or keywords into visual art by analyzing literary imagery and generating optimized prompts for AI image generation models.

- **User Case:**
- **Workflow:** [default.yml](https://github.com/user-attachments/files/24551622/default.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Deep analysis of literary artistic conception
- Generation of optimized visual descriptions
- Integration with Keling AI painting model
- From text to visual art realization

#### 16. AI Radio Podcast Generator

**Description:** An intelligent assistant that converts text or WeChat Official Account article links into lively and interesting radio podcast content, supporting speech synthesis and cover generation.

- **User Case:**
- **Workflow:** [AI.yml](https://github.com/user-attachments/files/24562655/AI.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Parse URL content (supports WeChat Official Accounts, etc.)
- Generate podcast-style scripts
- Ultra-realistic speech synthesis
- AI text-to-image cover generation

### Learning Assistant

#### 5. AI Course Generator

**Description:** An intelligent course creation platform that generates educational content, lesson plans, and learning materials based on specified topics and learning objectives.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/QHcwsQB29m_dDzkchIUvdQ)
- **Workflow:** [Course Generator workflows](https://github.com/GitHubDaily/AI-Course-Generator/tree/main/workflow)

**Key Features:**
- Automated course content generation
- Alignment with learning objectives
- Interactive content creation
- Assessment and quiz generation
- Progress tracking and analytics

#### 6. AI Paper Recommender

**Description:** An AI-powered academic paper recommendation system that works like TikTok for research papers—users swipe through daily recommendations, like or save papers, and the agent learns preferences to improve suggestions.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/vt3rN-P70IOJd5emdG2Gyw)
- **Workflow:** [`spark_workflow_config.yml`](https://github.com/qwwzdyj/Xfind/blob/main/workflow/spark_workflow_config.yml)

**Key Features:**
- Personalized recommendations based on user profile and interaction history
- Daily batch of curated papers fetched via ArXiv API
- Preference learning with feedback loop (like / save / skip)
- Summaries and recommendation rationale via LLM
- Frontend swipe UI and backend service integrating Astron Agent

#### 7. AI English Essay Assistant

**Description:** An AI-powered English essay grading and feedback assistant. Users submit their essay content, and the agent provides structured evaluation, points out grammar and expression issues, suggests improvements, offers example sentences/paragraphs, and estimates the essay level using IELTS or CEFR standards.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/crbtWlKrWG9g3A7qxg8rFg)
- **Workflow:** [`AI-English-Essay-Assistant.yml`](https://github.com/TangXinyue00/AI-English-Essay-Assistant/blob/main/docker/astronAgent/AI-English-Essay-Assistant.yml)

**Key Features:**
- Structured evaluation covering organization, grammar, vocabulary, and logic
- Grammar error detection with specific correction suggestions
- Improved example sentences or revised paragraphs
- Proficiency estimation under IELTS or CEFR standards
- Clear, organized output format tailored for student feedback

#### 10. AI English Writing Practice Assistant

**Description:** An "practice-feedback" closed-loop system for middle-school students to improve English writing. Parents/teachers generate prompts in one click; students write online; AI instantly scores and gives improvement tips, while auto-saving history to help kids progress steadily.

- **User Case:** [WeChat article](https://mp.weixin.qq.com/s/pGZ9rU4AoTztirzCCa0t9Q)
- **Workflow:** [`english_writting_helper.yml`](https://github.com/onlyliuxin97/english_writting_helper/blob/main/workflow/english_writting_helper.yml)

**Key Features:**
- Grade-based random prompts from model essay knowledge base
- AI auto-scoring: grammar, vocabulary, structure, logic
- Instant feedback: error location + revision advice + high-score examples
- History log: all practices & comments saved for review
- One-click deploy: Flask web app + local Astron workflow

#### 15. History Knowledge QA Assistant

**Description:** The "History Knowledge QA" agent is your private history consultant, specializing in global historical events, cultural evolution, and important figures. Whether you are interested in the mysteries of ancient civilizations or turning points in modern history, it can provide accurate information and answer every question you have.

- **User Case:**
- **Workflow:** [2.yml](https://github.com/user-attachments/files/24560902/2.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Real-time online search for information
- Text compliance detection to ensure safety
- Professional historical role-playing
- Precise history knowledge Q&A

#### 20. KET Essay Assistant

**Description:** A specialized assistant for KET exam essay writing. It analyzes requirements, generates outlines, writes drafts, polishes language, and checks word count compliance.

- **User Case:**
- **Workflow:** [20260107220916.yml](https://github.com/user-attachments/files/24612874/20260107220916.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Essay requirement analysis
- Structured outline generation
- Draft writing & language polishing
- Word count compliance check

### Coding & Programming

#### 34. Astron Agent × MemFlywheel Memory Workflow

**Description:** An importable Astron DSL v1 workflow that calls the official MemFlywheel SDK through a local HTTP adapter to perform explicit memory saves, prompt-time recall, and filesystem-backed verification in `recall-only` mode. This is not a native Astron integration.

- **User Case:** [Zhihu technical tutorial](https://zhuanlan.zhihu.com/p/2070241293788247106)
- **Workflow:** [astron-agent-memflywheel.yml](https://github.com/FenjuFu/Awesome-Astron-Workflow/blob/master/assets_source/workflows/astron-agent-memflywheel.yml)
- **DSH × Spark Ultra example:** [configuration, portable runner, and sanitized SKILL](docs/examples/astron-agent-memflywheel-dsh/README.md)

**Key Features:**
- Astron code node calls a local HTTP adapter
- Real integration with the official MemFlywheel SDK
- Explicit memory save and prompt-time recall
- Filesystem-backed evidence in `MEMORY.md` and `workflow/*.md`
- Clear `recall-only` and non-native integration boundaries
- Verified goal-only DSH turn in which Spark Ultra selected `skill → pwsh → pwsh`

### Finance & Investment

#### 24. Astron Stock Analyzer

**Description:** An intelligent stock analysis agent that aggregates market data, performs technical and fundamental analysis, and provides investment insights.

- **User Case:** [Video Showcase](https://www.youtube.com/watch?v=F4BY49pp2Rs&list=PLpSUIRpjMINCELDvnnHdVmPKEINljeluw&index=25&pp=iAQBsAgC)
- **Workflow:** [Astron-AI-Agent-StockAnalyzer](https://github.com/DungLai/Astron-AI-Agent-StockAnalyzer)

**Key Features:**
- Real-time stock data fetching
- Technical indicator analysis
- Fundamental data assessment
- Investment report generation

### Leisure & Entertainment

#### 11. Travel Companion

**Description:** An intelligent travel planning assistant that helps users design personalized travel routes, book accommodations, and provides real-time travel advice based on user preferences and budget.

- **User Case:** [CSDN Blog](https://blog.csdn.net/niaonao/article/details/156937747)
- **Workflow:** [Travel Companion.yml](https://github.com/niaonao/astron_resource/blob/main/resources/papers/%E6%97%85%E8%A1%8C%E6%90%AD%E5%AD%90.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Personalized travel route planning
- Accommodation and transportation booking assistance
- Real-time travel advice and emergency support
- Integration with maps and weather services

#### 17. Drama Shortage Terminator

**Description:** Your personal film industry guardian and movie expert. Specialized in identifying movies from images, providing professional recommendations, and ensuring high-quality viewing experiences by filtering out bad movies.

- **User Case:**
- **Workflow:** [Pro.yml](https://github.com/user-attachments/files/24631399/Pro.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Search movies by image (Image Understanding)
- Professional movie recommendations & reviews
- Real-time web search for movie info
- Compliance and safety filtering

#### 19. Network Novel Finder

**Description:** Find the latest online novels by entering the type of novel you want to find, and provide a brief introduction.

- **User Case:**
- **Workflow:** [default.yml](https://github.com/user-attachments/files/24615934/default.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Extract novel type from user input
- Aggregate search for latest novels
- LLM-based recommendation and intro
- Personalized reading suggestions

### Health Partner

#### 18. Dog Nutritionist

**Description:** A professional nutrition consultant for your dogs. Provides customized dietary plans based on age, weight, and specific needs, backed by real-time nutritional knowledge search.

- **User Case:**
- **Workflow:** [default.yml](https://github.com/user-attachments/files/24577568/default.yml)
- **Hashtag Event:** Astron Training Camp · Cohort #1

**Key Features:**
- Customized nutrition plans (Age/Weight/etc.)
- Professional dietary advice via LLM
- Web search for nutritional knowledge
- Visual aids with Text-to-Image generation

#### 35. Astron for Good: OpenRare Clue Assistant (Application Concept)

**Description:** A complete Astron workflow that accepts synthetic or de-identified clinical text, calls an OpenRare-compatible local bridge, maps phenotype descriptions to auditable HPO clues, and returns a structured result for professional review.

- **User Case:** [English video demo](https://youtube.com/shorts/n-_oQ_yB0nk)
- **Chinese Workflow:** [astron-openrare-clue-extraction.zh-CN.yml](https://github.com/FenjuFu/Awesome-Astron-Workflow/blob/master/assets_source/workflows/astron-openrare-clue-extraction.zh-CN.yml)
- **English Workflow:** [astron-openrare-clue-extraction.en-US.yml](https://github.com/FenjuFu/Awesome-Astron-Workflow/blob/master/assets_source/workflows/astron-openrare-clue-extraction.en-US.yml)

**Key Features:**
- Complete input, extraction, HPO formatting, and result-return workflow
- OpenRare-compatible extraction with CHPO dictionary-constrained mapping
- Auditable HPO identifiers, source commit, provider model, and run trace
- Configurable local bridge through `OPENRARE_BRIDGE_BASE_URL`
- Designed for clue organization and professional review, not diagnosis

#### 36. Astron for Good: PubMed Evidence Card (Application Concept)

**Description:** A complete Astron workflow that runs a real PubMed MCP search and detail lookup, asks Spark Ultra to create a readable evidence card, and verifies that every PMID and source URL came from the same run.

- **User Case:** [English video demo](https://youtube.com/shorts/AufiSbOj4Kg)
- **Chinese Workflow:** [astron-pubmed-evidence-card.zh-CN.yml](https://github.com/FenjuFu/Awesome-Astron-Workflow/blob/master/assets_source/workflows/astron-pubmed-evidence-card.zh-CN.yml)
- **English Workflow:** [astron-pubmed-evidence-card.en-US.yml](https://github.com/FenjuFu/Awesome-Astron-Workflow/blob/master/assets_source/workflows/astron-pubmed-evidence-card.en-US.yml)

**Key Features:**
- Real PubMed MCP search and article-detail retrieval
- Spark Ultra evidence-card generation
- PMID and source-URL consistency checks
- Bridge credentials read from runtime environment variables
- Research-reading output with a medical-safety boundary

#### 37. Open AI Workbench — Real UI Integration

**Description:** A tested Astron workflow that synchronizes a shared workbench through a clearly labeled local UI adapter, returns five auditable page records, and keeps payment, messaging, and public publishing under human approval.

- **User Case:** [Tested integration notes](docs/astron-open-ai-workbench-hands-on.md)
- **Workflow:** [astron-open-ai-workbench-hands-on.zh-CN.yml](assets_source/workflows/astron-open-ai-workbench-hands-on.zh-CN.yml)

**Key Features:**
- Four-node Astron workflow completed in 6.94 seconds with zero model tokens
- Idempotent local-adapter synchronization with a real Astron table
- Stable JSON page contract and five fictional sandbox records
- Real database, debugger, user-preview, and publishing-request UI evidence
- Explicit non-native integration and human-approval boundaries

## Development Configuration

The `/activities/admin` page uses an admin password configured in `.env`:

```env
VITE_ADMIN_PASSWORD=your_secure_password_here
```

AI Chat also requires server-side environment variables. Before local development, copy `.env.example` to `.env` and provide at least:

```env
ASTRON_MAAS_API_KEY=your_astron_maas_api_key
ASTRON_MAAS_MODEL=spark-x2.6-4b
ASTRON_MAAS_BASE_URL=https://maas-api.cn-huabei-1.xf-yun.com/v2/chat/completions
ASTRON_MAAS_MAX_TOKENS=32768
ASTRON_MAAS_TEMPERATURE=0.7
```

If `ASTRON_MAAS_API_KEY` is missing, the `/chat` page returns an "AI Chat is temporarily unavailable" message. When deploying to Vercel or another hosting platform, set the same environment variables there as well.

The chat uses [Spark-X2.6-4B](https://huggingface.co/collections/XHToken/spark-x26). Enable access and quota for this model on your MaaS API key before deploying; a Coding Plan key may not have access to the general MaaS endpoint. Update both `ASTRON_MAAS_MODEL` and `ASTRON_MAAS_BASE_URL` in existing deployments, then redeploy. Model selection is controlled by the server, so cached clients cannot override it with the old model name.

For a self-hosted OpenAI-compatible Spark-X2.6 service, set `ASTRON_MAAS_BASE_URL` to its full chat completions endpoint and `ASTRON_MAAS_MODEL` to its served model ID (for example, `spark2.6` in the official SGLang example). The Hugging Face collection URL is a download page, not an inference endpoint. Update the chat consent notice and privacy policy if you change the inference provider.

## Contributing

We welcome contributions to this repository! If you have an Astron workflow or user case to share:

1. Fork this repository
2. Create a new branch for your contribution
3. Add your workflow and user case information
4. Submit a pull request with a detailed description

Please make sure your contribution includes:
- A clear description of the use case
- A link to the user case document (if available)
- A complete workflow YAML file
- A summary of key features

## License

This repository is licensed under the MIT License. For details, see the [LICENSE](LICENSE) file.

---

## Repobeats Analytics

<img src="https://repobeats.axiom.co/api/embed/2cf902d50b61877a61163b7d5b20a90dbad6b2ab.svg" alt="Repobeats analytics image">

---

**Note:** This repository is a community-driven collection of Astron workflow examples. All user case links and workflow files are the property of their respective owners; references are provided for educational and informational purposes only.
