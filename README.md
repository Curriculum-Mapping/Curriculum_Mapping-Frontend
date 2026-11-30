# Curriculum Mapping System

The frontend runs independently with demo accounts and local browser data. The extractor loads sample learning outcomes and previews PDFs selected in the current tab.

## 1. Project Description

The Curriculum Mapping System is a web-based platform designed to help educational institutions manage, review, and align their academic curricula. It provides a centralised environment where lecturers and program coordinators can organise course information and extract learning outcomes from course syllabi, establishing a foundation for future mapping between Course Learning Outcomes (CLOs) and Program Learning Outcomes (PLOs).

The system aims to simplify curriculum management, improve curriculum consistency, reduce administrative workload, and support continuous improvement in educational quality.

## 2. Problem Statement

Traditional curriculum mapping often relies on spreadsheets, syllabus documents, and manual data entry. As the number of courses and learning outcomes increases, managing and reviewing curriculum information becomes increasingly challenging.

Educational institutions may experience the following problems:

- Time-consuming extraction and organisation of learning outcomes from course syllabi.
- Inconsistent and fragmented curriculum information across different documents.
- Difficulty identifying gaps, overlaps, and misalignments between course and program learning outcomes.
- Limited visibility into how individual courses contribute to overall program objectives.
- Difficulty maintaining historical curriculum records across academic years.
- Inefficient collaboration between lecturers and program coordinators.

These challenges make curriculum review and improvement more complicated and increase the risk of human error.

## 3. Proposed Solutions and Features

| Feature | Description |
|---|---|
| **Centralised Course Management** | Organises course information, syllabi, and learning outcomes within a single platform. |
| **Automated CLO Extraction** | Extracts Course Learning Outcomes from uploaded PDF and Word syllabus documents, reducing manual data entry. |
| **Learning Outcome Review** | Allows lecturers to review, add, modify, remove, and reorder extracted learning outcomes while referring to the original syllabus. |
| **Course Workspace** | Provides a dedicated working environment for each course, containing course information, syllabi, learning outcomes, drafts, and historical records. |
| **Draft Management** | Allows lecturers to save unfinished work and resume reviewing learning outcomes later. |
| **Version History** | Preserves previous versions of learning outcomes for future reference and comparison. |
| **Academic Year Management** | Organises courses by academic year, study year, and term without overwriting previous academic records. |
| **Course Overview** | Provides program coordinators with an overview of courses and their progress within the academic program. |
| **Activity Tracking** | Records relevant system activities to improve transparency and accountability. |
| **Data Export** | Allows confirmed learning outcomes to be exported for academic documentation and reporting. |
| **Role-Based Access** | Provides different access permissions according to the responsibilities of each user. |

## 4. Target Users

### Lecturers

Academic staff responsible for delivering courses, maintaining course syllabi, and ensuring that course learning outcomes accurately reflect the intended knowledge and skills students should acquire.

### Program Coordinators

Academic staff responsible for overseeing an educational program, monitoring course information, reviewing curriculum consistency, and supporting curriculum development and quality improvement.

## 5. User Roles and Responsibilities

### 5.1. Lecturers

Lecturers primarily focus on managing and reviewing the learning outcomes of their associated courses.

They can:

- Select or create courses during onboarding.
- Access and switch between their associated courses.
- View course information and historical academic records.
- Upload course syllabi in PDF or Word format.
- Automatically extract Course Learning Outcomes from syllabi.
- Review extracted outcomes alongside the original document.
- Add, edit, remove, and reorder learning outcomes.
- Save and resume unfinished extraction drafts.
- Confirm and export reviewed learning outcomes.
- Access previous versions of course learning outcomes.
- Manage their account and appearance preferences.

Lecturers working on the same course share its records, ensuring that curriculum information remains consistent.

### 5.2. Program Coordinators

Program coordinators primarily focus on overseeing curriculum information and monitoring courses across their academic program.

They can:

- Access an overview of all courses within their program.
- Search and filter courses by academic year, study year, and term.
- Access individual course workspaces.
- View course syllabi, learning outcomes, and historical records.
- Modify course information, including course code, title, credits, study hours, and description.
- Monitor the progress of learning outcome extraction and review.
- Review recorded activities performed by users.
- Maintain an overview of curriculum information across academic years.
- Manage their account and appearance preferences.

### 5.3. User Permission Comparison

| Functionality | Lecturer | Program Coordinator |
|---|:---:|:---:|
| Access associated courses | ✓ | ✓ |
| Access all courses in the program | — | ✓ |
| Create courses | ✓ | — |
| Modify course information | — | ✓ |
| View Course Workspace | ✓ | ✓ |
| Upload syllabi and extract CLOs | ✓ | — |
| Review and modify extracted CLOs | ✓ | — |
| Save extraction drafts | ✓ | — |
| Confirm and export CLOs | ✓ | — |
| View historical records | ✓ | ✓ |
| Access Course Overview | — | ✓ |
| Monitor system activities | — | ✓ |
| Manage personal account | ✓ | ✓ |

## 6. Current Project Scope

The current development phase focuses on establishing a reliable foundation for curriculum mapping through course management, automated learning outcome extraction, human review, and centralised academic records.

Direct mapping between Course Learning Outcomes and Program Learning Outcomes, curriculum alignment analysis, and mapping validation are planned for future development and are not included in the current implementation phase.

## 7. Expected Benefits

- Reduce repetitive administrative work for lecturers.
- Improve the accuracy and consistency of curriculum information.
- Improve collaboration between lecturers and program coordinators.
- Increase transparency and traceability of curriculum changes.
- Preserve academic records across different academic years.
- Establish a reliable foundation for future curriculum mapping and quality assurance.
