// Task Management System
class KanbanBoard {
    constructor() {
        this.tasks = this.loadFromLocalStorage();
        this.draggedElement = null;
        this.init();
    }

    init() {
        this.renderBoard();
        this.attachEventListeners();
    }

    // Event Listeners
    attachEventListeners() {
        document.getElementById('addTaskBtn').addEventListener('click', () => this.openModal());
        document.getElementById('trackBtn').addEventListener('click', () => this.openTrackingModal());
        document.querySelector('.close').addEventListener('click', () => this.closeModal());
        document.getElementById('cancelBtn').addEventListener('click', () => this.closeModal());
        document.getElementById('taskForm').addEventListener('submit', (e) => this.createTask(e));
        
        // Close tracking modal
        document.querySelectorAll('.close-tracking').forEach(btn => {
            btn.addEventListener('click', () => this.closeTrackingModal());
        });
        
        window.addEventListener('click', (e) => {
            const taskModal = document.getElementById('taskModal');
            const trackingModal = document.getElementById('trackingModal');
            if (e.target === taskModal) this.closeModal();
            if (e.target === trackingModal) this.closeTrackingModal();
        });

        // Drag and Drop for columns
        document.querySelectorAll('.tasks-wrapper').forEach(wrapper => {
            wrapper.addEventListener('dragover', (e) => this.handleDragOver(e));
            wrapper.addEventListener('drop', (e) => this.handleDrop(e));
            wrapper.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        });
    }

    // Modal Management
    openModal() {
        document.getElementById('taskModal').classList.add('active');
        document.getElementById('taskTitle').focus();
    }

    closeModal() {
        document.getElementById('taskModal').classList.remove('active');
        document.getElementById('taskForm').reset();
    }

    // Create Task
    createTask(e) {
        e.preventDefault();
        
        const title = document.getElementById('taskTitle').value.trim();
        const description = document.getElementById('taskDescription').value.trim();
        const dueDate = document.getElementById('taskDueDate').value;

        if (!title) return;

        const task = {
            id: Date.now().toString(),
            title,
            description,
            dueDate,
            status: 'todo',
            createdAt: new Date().toISOString()
        };

        this.tasks.push(task);
        this.saveToLocalStorage();
        this.renderBoard();
        this.closeModal();
    }

    // Delete Task
    deleteTask(taskId) {
        if (confirm('Are you sure you want to delete this task?')) {
            this.tasks = this.tasks.filter(task => task.id !== taskId);
            this.saveToLocalStorage();
            this.renderBoard();
        }
    }

    // Render Board
    renderBoard() {
        const columns = ['todo', 'inprogress', 'review', 'done'];
        
        columns.forEach(status => {
            const wrapper = document.querySelector(`[data-column="${status}"]`);
            const tasksInColumn = this.tasks.filter(task => task.status === status);
            
            wrapper.innerHTML = tasksInColumn.map(task => this.createTaskCard(task)).join('');
            
            // Update task count
            const column = wrapper.closest('.column');
            column.querySelector('.task-count').textContent = tasksInColumn.length;

            // Attach drag events to task cards
            wrapper.querySelectorAll('.task-card').forEach(card => {
                card.addEventListener('dragstart', (e) => this.handleDragStart(e));
                card.addEventListener('dragend', (e) => this.handleDragEnd(e));
            });

            // Attach delete events
            wrapper.querySelectorAll('.task-delete').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const taskId = btn.closest('.task-card').dataset.taskId;
                    this.deleteTask(taskId);
                });
            });
        });
    }

    // Create Task Card HTML
    createTaskCard(task) {
        const isOverdue = task.dueDate && new Date(task.dueDate) < new Date();
        const dueDateClass = isOverdue ? 'overdue' : '';
        const statusBadge = this.getStatusBadge(task.status);
        
        return `
            <div class="task-card" draggable="true" data-task-id="${task.id}">
                <div class="task-header">
                    <div class="task-title">${this.escapeHtml(task.title)}</div>
                    <button class="task-delete" title="Delete task">×</button>
                </div>
                ${task.description ? `<div class="task-description">${this.escapeHtml(task.description)}</div>` : ''}
                ${task.dueDate ? `<div class="task-due-date ${dueDateClass}">📅 ${this.formatDate(task.dueDate)}</div>` : ''}
                ${statusBadge}
            </div>
        `;
    }

    // Get Status Badge HTML
    getStatusBadge(status) {
        const statusConfig = {
            'todo': { text: 'Incomplete', color: '#eb5a46', icon: '❌' },
            'inprogress': { text: 'In Progress', color: '#f2d600', icon: '⏳' },
            'review': { text: 'Review', color: '#0079bf', icon: '👀' },
            'done': { text: 'Completed', color: '#61bd4f', icon: '✅' }
        };

        const config = statusConfig[status];
        if (!config) return '';

        return `
            <div class="task-status-badge" style="background-color: ${config.color}">
                <span class="status-icon">${config.icon}</span>
                <span class="status-text">${config.text}</span>
            </div>
        `;
    }

    // Drag and Drop Handlers
    handleDragStart(e) {
        this.draggedElement = e.target;
        e.target.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', e.target.dataset.taskId);
    }

    handleDragEnd(e) {
        e.target.classList.remove('dragging');
        document.querySelectorAll('.tasks-wrapper').forEach(wrapper => {
            wrapper.classList.remove('drag-over');
        });
        document.querySelectorAll('.task-card').forEach(card => {
            card.classList.remove('drag-over');
        });
    }

    handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        
        // Add visual feedback for the wrapper
        const wrapper = e.currentTarget;
        wrapper.classList.add('drag-over');
        
        // Handle dropping between tasks
        const afterElement = this.getDragAfterElement(wrapper, e.clientY);
        const draggable = document.querySelector('.dragging');
        
        if (afterElement == null) {
            wrapper.appendChild(draggable);
        } else {
            wrapper.insertBefore(draggable, afterElement);
        }
    }

    handleDragLeave(e) {
        if (e.target.classList.contains('tasks-wrapper')) {
            e.target.classList.remove('drag-over');
        }
    }

    handleDrop(e) {
        e.preventDefault();
        e.stopPropagation();

        const wrapper = e.currentTarget;
        wrapper.classList.remove('drag-over');

        if (this.draggedElement) {
            const taskId = this.draggedElement.dataset.taskId;
            const newStatus = wrapper.dataset.column;
            
            // Update the task status in our data
            this.updateTaskStatus(taskId, newStatus);
            
            // Re-render to ensure data consistency
            this.renderBoard();
        }
    }

    // Helper function to determine where to drop the element
    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.task-card:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    // Update Task Status
    updateTaskStatus(taskId, newStatus) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            task.status = newStatus;
            this.saveToLocalStorage();
            this.renderBoard();
        }
    }

    // Local Storage Management
    saveToLocalStorage() {
        localStorage.setItem('kanbanTasks', JSON.stringify(this.tasks));
    }

    loadFromLocalStorage() {
        const data = localStorage.getItem('kanbanTasks');
        return data ? JSON.parse(data) : [];
    }

    // Tracking Modal Functions
    openTrackingModal() {
        document.getElementById('trackingModal').classList.add('active');
        this.updateTrackingStats();
        this.renderChart();
    }

    closeTrackingModal() {
        document.getElementById('trackingModal').classList.remove('active');
    }

    updateTrackingStats() {
        const totalTasks = this.tasks.length;
        const incompleteTasks = this.tasks.filter(task => task.status === 'todo').length;
        const inProgressTasks = this.tasks.filter(task => task.status === 'inprogress').length;
        const completedTasks = this.tasks.filter(task => task.status === 'done').length;

        document.getElementById('totalTasks').textContent = totalTasks;
        document.getElementById('incompleteTasks').textContent = incompleteTasks;
        document.getElementById('inProgressTasks').textContent = inProgressTasks;
        document.getElementById('completedTasks').textContent = completedTasks;
    }

    renderChart() {
        const ctx = document.getElementById('progressChart').getContext('2d');
        
        // Count tasks by status
        const todoCount = this.tasks.filter(task => task.status === 'todo').length;
        const inProgressCount = this.tasks.filter(task => task.status === 'inprogress').length;
        const reviewCount = this.tasks.filter(task => task.status === 'review').length;
        const doneCount = this.tasks.filter(task => task.status === 'done').length;

        // Prepare data
        const data = {
            labels: ['To Do', 'In Progress', 'Review', 'Done'],
            datasets: [{
                label: 'Task Distribution',
                data: [todoCount, inProgressCount, reviewCount, doneCount],
                backgroundColor: [
                    '#eb5a46', // Red for To Do
                    '#f2d600', // Yellow for In Progress
                    '#0079bf', // Blue for Review
                    '#61bd4f'  // Green for Done
                ],
                borderColor: [
                    '#d74a36',
                    '#e6c60d',
                    '#0066a3',
                    '#51a840'
                ],
                borderWidth: 2,
                borderRadius: 4,
                borderSkipped: false,
            }]
        };

        const config = {
            type: 'bar',
            data: data,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0, 0, 0, 0.8)',
                        titleColor: '#fff',
                        bodyColor: '#fff',
                        borderColor: '#333',
                        borderWidth: 1
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(0, 0, 0, 0.1)'
                        },
                        ticks: {
                            stepSize: 1
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        };

        // Destroy existing chart if it exists
        if (this.chartInstance) {
            this.chartInstance.destroy();
        }

        // Create new chart
        this.chartInstance = new Chart(ctx, config);
    }

    // Utility Functions
    formatDate(dateString) {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }

    escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
}

// Initialize Kanban Board
document.addEventListener('DOMContentLoaded', () => {
    new KanbanBoard();
});
