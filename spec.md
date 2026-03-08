# Todo List App

## Current State
New project. No existing backend or frontend code.

## Requested Changes (Diff)

### Add
- A full-stack Todo List application with a Motoko backend and React frontend.
- Backend: persistent storage of todo items per user (anonymous or authenticated), CRUD operations (create, read, update, delete).
- Frontend: input field to add new todos, list view of all todos, checkbox to mark complete/incomplete, delete button per item, filter tabs (All, Active, Completed), empty state when no todos exist.

### Modify
- N/A (new project)

### Remove
- N/A (new project)

## Implementation Plan
1. Generate Motoko backend with todo data model (id, text, completed, createdAt) and CRUD methods: addTodo, getTodos, updateTodo, deleteTodo, toggleTodo.
2. Build React frontend with:
   - Top-level input + add button
   - Filtered list of todo items with checkbox (toggle complete) and delete button per item
   - Filter tabs: All, Active, Completed
   - Empty state UI for each filter
   - Counter showing remaining active todos
