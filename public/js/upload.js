// Video Upload Module
let selectedFile = null;
let currentUploadQueueId = null;

// Initialize upload functionality
document.addEventListener('DOMContentLoaded', () => {
    const uploadZone = document.getElementById('uploadZone');
    const fileInput = document.getElementById('videoFileInput');
    const uploadForm = document.getElementById('uploadForm');

    // Click to upload
    uploadZone.addEventListener('click', () => {
        fileInput.click();
    });

    // Drag and drop
    uploadZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadZone.classList.add('drag-over');
    });

    uploadZone.addEventListener('dragleave', () => {
        uploadZone.classList.remove('drag-over');
    });

    uploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadZone.classList.remove('drag-over');

        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFileSelect(files[0]);
        }
    });

    // File input change
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFileSelect(e.target.files[0]);
        }
    });

    // Form submit
    uploadForm.addEventListener('submit', handleUploadSubmit);
});

// Handle file selection
function handleFileSelect(file) {
    if (!file.type.startsWith('video/')) {
        alert('Silakan pilih file video yang valid.');
        return;
    }

    selectedFile = file;

    // Show file preview
    document.getElementById('filePreview').classList.remove('hidden');
    document.getElementById('fileName').textContent = file.name;
    document.getElementById('fileSize').textContent = formatFileSize(file.size);

    // Auto-fill title from filename if empty
    const titleInput = document.getElementById('videoTitle');
    if (!titleInput.value) {
        const filename = file.name.replace(/\.[^/.]+$/, ""); // Remove extension
        titleInput.value = filename;
    }
}

// Handle upload form submit
async function handleUploadSubmit(e) {
    e.preventDefault();

    if (!selectedFile) {
        alert('Silakan pilih file video terlebih dahulu.');
        return;
    }

    const channelId = document.getElementById('uploadChannelSelect').value;
    if (!channelId) {
        alert('Silakan pilih channel terlebih dahulu.');
        return;
    }

    // Prepare form data
    const formData = new FormData();
    formData.append('video', selectedFile);
    formData.append('channelId', channelId);
    formData.append('title', document.getElementById('videoTitle').value);
    formData.append('description', document.getElementById('videoDescription').value);
    formData.append('tags', document.getElementById('videoTags').value);
    formData.append('categoryId', document.getElementById('videoCategory').value);
    formData.append('privacyStatus', document.getElementById('videoPrivacy').value);

    // Show progress UI
    document.getElementById('uploadForm').classList.add('hidden');
    document.getElementById('uploadProgress').classList.remove('hidden');

    try {
        const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (response.ok) {
            currentUploadQueueId = result.queueId;
            console.log('Upload started, queue ID:', currentUploadQueueId);
        } else {
            throw new Error(result.error || 'Upload failed');
        }
    } catch (error) {
        console.error('Upload error:', error);
        alert('Gagal mengunggah video: ' + error.message);
        resetUploadForm();
    }
}

// Update upload progress (called from WebSocket)
function updateUploadProgress(queueId, progress, status) {
    if (queueId === currentUploadQueueId) {
        const progressFill = document.getElementById('progressFill');
        const progressText = document.getElementById('progressText');

        progressFill.style.width = progress + '%';
        progressText.textContent = progress + '%';

        if (status === 'uploading') {
            progressText.textContent = `Uploading: ${progress}%`;
        }
    }

    // Also update in upload queue view
    loadUploadQueue();
}

// Handle upload completed
function handleUploadCompleted(queueId, videoId) {
    if (queueId === currentUploadQueueId) {
        alert('🎉 Video berhasil diupload!');
        resetUploadForm();
        document.getElementById('uploadModal').classList.remove('active');

        // Reload dashboard if active
        const activeView = document.querySelector('.nav-tab.active').dataset.view;
        if (activeView === 'dashboard') {
            loadDashboard();
        }
    }

    loadUploadQueue();
}

// Handle upload failed
function handleUploadFailed(queueId, error) {
    if (queueId === currentUploadQueueId) {
        alert('❌ Upload gagal: ' + error);
        resetUploadForm();
    }

    loadUploadQueue();
}

// Reset upload form
function resetUploadForm() {
    selectedFile = null;
    currentUploadQueueId = null;

    document.getElementById('uploadForm').reset();
    document.getElementById('uploadForm').classList.remove('hidden');
    document.getElementById('uploadProgress').classList.add('hidden');
    document.getElementById('filePreview').classList.add('hidden');

    const progressFill = document.getElementById('progressFill');
    const progressText = document.getElementById('progressText');
    progressFill.style.width = '0%';
    progressText.textContent = '0%';
}

// Load upload queue
async function loadUploadQueue() {
    try {
        const response = await fetch('/api/uploads');
        const uploads = await response.json();

        const uploadQueue = document.getElementById('uploadQueue');

        if (uploads.length === 0) {
            uploadQueue.innerHTML = `
        <div class="empty-state">
          <p>Tidak ada upload dalam antrian</p>
        </div>
      `;
            return;
        }

        uploadQueue.innerHTML = uploads.map(upload => {
            const channel = channels.find(c => c.channel_id === upload.channel_id);
            const statusColor = {
                'pending': 'var(--text-muted)',
                'uploading': 'var(--info)',
                'completed': 'var(--success)',
                'failed': 'var(--error)'
            }[upload.status] || 'var(--text-secondary)';

            return `
        <div class="card mb-2 fade-in">
          <div style="display: flex; justify-content: space-between; align-items: center;">
            <div style="flex: 1;">
              <h3 style="margin-bottom: 0.5rem;">${upload.title}</h3>
              <p style="color: var(--text-secondary); font-size: 0.875rem; margin-bottom: 0.5rem;">
                Channel: ${channel ? channel.channel_name : 'Unknown'}
              </p>
              ${upload.status === 'uploading' ? `
                <div class="progress-bar">
                  <div class="progress-fill" style="width: ${upload.progress}%"></div>
                </div>
                <p style="font-size: 0.875rem; margin-top: 0.5rem;">${upload.progress}%</p>
              ` : ''}
              ${upload.status === 'failed' && upload.error_message ? `
                <p class="text-error" style="font-size: 0.875rem;">${upload.error_message}</p>
              ` : ''}
            </div>
            <div style="text-align: right;">
              <span style="color: ${statusColor}; font-weight: 600; text-transform: uppercase; font-size: 0.875rem;">
                ${upload.status}
              </span>
              <p style="color: var(--text-muted); font-size: 0.75rem; margin-top: 0.25rem;">
                ${formatDate(new Date(upload.created_at).toISOString())}
              </p>
            </div>
          </div>
        </div>
      `;
        }).join('');
    } catch (error) {
        console.error('Error loading upload queue:', error);
    }
}
