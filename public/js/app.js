// Main Application Logic
let currentChannel = null;
let channels = [];
let ws = null;

// Initialize WebSocket connection
function initWebSocket() {
    const wsProtocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws = new WebSocket(`${wsProtocol}//${location.host}`);

    ws.onopen = () => {
        console.log('🔌 WebSocket connected');
    };

    ws.onmessage = (event) => {
        const data = JSON.parse(event.data);
        handleWebSocketMessage(data);
    };

    ws.onerror = (error) => {
        console.error('WebSocket error:', error);
    };

    ws.onclose = () => {
        console.log('🔌 WebSocket disconnected, reconnecting...');
        setTimeout(initWebSocket, 3000);
    };
}

// Handle WebSocket messages
function handleWebSocketMessage(data) {
    switch (data.type) {
        case 'channel_added':
            loadChannels();
            break;
        case 'channel_deleted':
            loadChannels();
            break;
        case 'upload_progress':
            updateUploadProgress(data.queueId, data.progress, data.status);
            break;
        case 'upload_completed':
            handleUploadCompleted(data.queueId, data.videoId);
            break;
        case 'upload_failed':
            handleUploadFailed(data.queueId, data.error);
            break;
    }
}

// Load channels from API
async function loadChannels() {
    try {
        const response = await fetch('/api/channels');
        channels = await response.json();

        const channelList = document.getElementById('channelList');
        const uploadChannelSelect = document.getElementById('uploadChannelSelect');
        const videoChannelFilter = document.getElementById('videoChannelFilter');

        if (channels.length === 0) {
            channelList.innerHTML = `
        <div class="empty-state">
          <p>Belum ada channel.</p>
          <p class="text-muted">Klik "Tambah" untuk memulai</p>
        </div>
      `;
            return;
        }

        // Render channel list
        channelList.innerHTML = channels.map(channel => `
      <div class="channel-item ${currentChannel?.channel_id === channel.channel_id ? 'active' : ''}" 
           data-channel-id="${channel.channel_id}"
           onclick="selectChannel('${channel.channel_id}')">
        <img src="${channel.thumbnail_url || '/assets/images/default-avatar.png'}" 
             alt="${channel.channel_name}" 
             class="channel-avatar">
        <div class="channel-info">
          <div class="channel-name">${channel.channel_name}</div>
          <div class="channel-stats">Channel aktif</div>
        </div>
      </div>
    `).join('');

        // Populate select dropdowns
        const channelOptions = channels.map(channel =>
            `<option value="${channel.channel_id}">${channel.channel_name}</option>`
        ).join('');

        uploadChannelSelect.innerHTML = '<option value="">-- Pilih Channel --</option>' + channelOptions;
        videoChannelFilter.innerHTML = '<option value="">Semua Channel</option>' + channelOptions;

        // Select first channel if none selected
        if (!currentChannel && channels.length > 0) {
            selectChannel(channels[0].channel_id);
        }
    } catch (error) {
        console.error('Error loading channels:', error);
    }
}

// Select a channel
async function selectChannel(channelId) {
    currentChannel = channels.find(c => c.channel_id === channelId);

    // Update UI
    document.querySelectorAll('.channel-item').forEach(item => {
        item.classList.toggle('active', item.dataset.channelId === channelId);
    });

    // Reload current view
    const activeView = document.querySelector('.nav-tab.active').dataset.view;
    switchView(activeView);
}

// Add new channel
async function addChannel() {
    try {
        const response = await fetch('/api/auth/url');
        const { authUrl } = await response.json();

        // Open OAuth window
        const width = 600;
        const height = 700;
        const left = (screen.width - width) / 2;
        const top = (screen.height - height) / 2;

        window.open(
            authUrl,
            'YouTube OAuth',
            `width=${width},height=${height},left=${left},top=${top}`
        );
    } catch (error) {
        console.error('Error adding channel:', error);
        alert('Gagal menambahkan channel. Silakan coba lagi.');
    }
}

// Load dashboard stats
async function loadDashboard() {
    const statsGrid = document.getElementById('statsGrid');
    const recentVideos = document.getElementById('recentVideos');

    if (!currentChannel) {
        statsGrid.innerHTML = `<div class="empty-state"><p>Pilih channel untuk melihat statistik</p></div>`;
        recentVideos.innerHTML = `<div class="empty-state"><p>Tidak ada video</p></div>`;
        return;
    }

    try {
        // Load analytics
        const analyticsResponse = await fetch(`/api/channels/${currentChannel.channel_id}/analytics`);
        const analytics = await analyticsResponse.json();

        // Render stats
        statsGrid.innerHTML = `
      <div class="stat-card fade-in">
        <div class="stat-icon">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
          </svg>
        </div>
        <div class="stat-value">${formatNumber(analytics.subscriberCount)}</div>
        <div class="stat-label">Subscribers</div>
      </div>
      
      <div class="stat-card fade-in">
        <div class="stat-icon" style="background: linear-gradient(135deg, #00C853, #00A843);">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/>
          </svg>
        </div>
        <div class="stat-value">${formatNumber(analytics.viewCount)}</div>
        <div class="stat-label">Total Views</div>
      </div>
      
      <div class="stat-card fade-in">
        <div class="stat-icon" style="background: linear-gradient(135deg, #2979FF, #1565C0);">
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M18 8h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V9a1 1 0 011-1zM4 2h2a1 1 0 011 1v18a1 1 0 01-1 1H4a1 1 0 01-1-1V3a1 1 0 011-1zm7 7h2a1 1 0 011 1v11a1 1 0 01-1 1h-2a1 1 0 01-1-1V10a1 1 0 011-1z"/>
          </svg>
        </div>
        <div class="stat-value">${formatNumber(analytics.videoCount)}</div>
        <div class="stat-label">Total Videos</div>
      </div>
    `;

        // Load recent videos
        const videosResponse = await fetch(`/api/channels/${currentChannel.channel_id}/videos`);
        const videos = await videosResponse.json();

        if (videos.length === 0) {
            recentVideos.innerHTML = `<div class="empty-state"><p>Belum ada video di channel ini</p></div>`;
        } else {
            recentVideos.innerHTML = videos.slice(0, 6).map(video => `
        <div class="video-card fade-in">
          <img src="${video.snippet.thumbnails?.medium?.url || ''}" 
               alt="${video.snippet.title}" 
               class="video-thumbnail">
          <div class="video-card-content">
            <div class="video-title">${video.snippet.title}</div>
            <div class="video-meta">${formatDate(video.snippet.publishedAt)}</div>
          </div>
        </div>
      `).join('');
        }
    } catch (error) {
        console.error('Error loading dashboard:', error);
        statsGrid.innerHTML = `<div class="empty-state text-error"><p>Gagal memuat statistik</p></div>`;
    }
}

// Switch between views
function switchView(viewName) {
    // Update tabs
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.view === viewName);
    });

    // Update views
    document.querySelectorAll('.view').forEach(view => {
        view.classList.add('hidden');
    });

    const activeView = document.getElementById(`${viewName}View`);
    if (activeView) {
        activeView.classList.remove('hidden');
    }

    // Load view data
    switch (viewName) {
        case 'dashboard':
            loadDashboard();
            break;
        case 'videos':
            loadAllVideos();
            break;
        case 'analytics':
            loadAnalytics();
            break;
        case 'uploads':
            loadUploadQueue();
            break;
    }
}

// Utility functions
function formatNumber(num) {
    if (num >= 1000000) {
        return (num / 1000000).toFixed(1) + 'M';
    } else if (num >= 1000) {
        return (num / 1000).toFixed(1) + 'K';
    }
    return num.toString();
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));

    if (days === 0) return 'Hari ini';
    if (days === 1) return 'Kemarin';
    if (days < 7) return `${days} hari lalu`;
    if (days < 30) return `${Math.floor(days / 7)} minggu lalu`;
    if (days < 365) return `${Math.floor(days / 30)} bulan lalu`;
    return `${Math.floor(days / 365)} tahun lalu`;
}

function formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Event Listeners
document.addEventListener('DOMContentLoaded', () => {
    // Initialize
    initWebSocket();
    loadChannels();

    // Add channel button
    document.getElementById('addChannelBtn').addEventListener('click', addChannel);

    // Upload video button
    document.getElementById('uploadVideoBtn').addEventListener('click', () => {
        if (channels.length === 0) {
            alert('Tambahkan channel terlebih dahulu sebelum upload video.');
            return;
        }
        document.getElementById('uploadModal').classList.add('active');
    });

    // Close upload modal
    document.getElementById('closeUploadModal').addEventListener('click', () => {
        document.getElementById('uploadModal').classList.remove('active');
    });

    // Nav tabs
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            switchView(tab.dataset.view);
        });
    });

    // Close modal when clicking overlay
    document.getElementById('uploadModal').addEventListener('click', (e) => {
        if (e.target.classList.contains('modal-overlay')) {
            e.target.classList.remove('active');
        }
    });
});
