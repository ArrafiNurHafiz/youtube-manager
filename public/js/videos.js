// Video Management Module

// Load all videos
async function loadAllVideos() {
    const allVideos = document.getElementById('allVideos');
    const channelFilter = document.getElementById('videoChannelFilter').value;

    if (channels.length === 0) {
        allVideos.innerHTML = `
      <div class="empty-state">
        <p>Tambahkan channel terlebih dahulu</p>
      </div>
    `;
        return;
    }

    allVideos.innerHTML = '<div class="spinner"></div>';

    try {
        let allVideosList = [];

        // Fetch videos from selected channel or all channels
        if (channelFilter) {
            const response = await fetch(`/api/channels/${channelFilter}/videos`);
            const videos = await response.json();
            allVideosList = videos.map(v => ({ ...v, channelId: channelFilter }));
        } else {
            // Fetch from all channels
            for (const channel of channels) {
                const response = await fetch(`/api/channels/${channel.channel_id}/videos`);
                const videos = await response.json();
                allVideosList.push(...videos.map(v => ({ ...v, channelId: channel.channel_id })));
            }
        }

        if (allVideosList.length === 0) {
            allVideos.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon">
            <svg viewBox="0 0 24 24" fill="currentColor">
              <path d="M18 4l2 4h-3l-2-4h-2l2 4h-3l-2-4H8l2 4H7L5 4H4c-1.1 0-1.99.9-1.99 2L2 18c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V4h-4z"/>
            </svg>
          </div>
          <p class="empty-state-title">Belum ada video</p>
          <p>Mulai upload video pertama Anda</p>
        </div>
      `;
            return;
        }

        // Render videos
        allVideos.innerHTML = allVideosList.map(video => {
            const channel = channels.find(c => c.channel_id === video.channelId);
            return `
        <div class="video-card fade-in" onclick="viewVideoDetails('${video.id.videoId || video.snippet.resourceId?.videoId}', '${video.channelId}')">
          <img src="${video.snippet.thumbnails?.medium?.url || video.snippet.thumbnails?.default?.url}" 
               alt="${video.snippet.title}" 
               class="video-thumbnail">
          <div class="video-card-content">
            <div class="video-title">${video.snippet.title}</div>
            <div class="video-meta">
              ${channel ? channel.channel_name : ''} • ${formatDate(video.snippet.publishedAt)}
            </div>
          </div>
        </div>
      `;
        }).join('');
    } catch (error) {
        console.error('Error loading videos:', error);
        allVideos.innerHTML = `
      <div class="empty-state text-error">
        <p>Gagal memuat video</p>
      </div>
    `;
    }
}

// View video details (placeholder for future implementation)
function viewVideoDetails(videoId, channelId) {
    console.log('View video:', videoId, 'from channel:', channelId);
    // Future: Open modal with video details, edit options, analytics, etc.
    window.open(`https://www.youtube.com/watch?v=${videoId}`, '_blank');
}

// Event listener for channel filter
document.addEventListener('DOMContentLoaded', () => {
    const videoChannelFilter = document.getElementById('videoChannelFilter');
    if (videoChannelFilter) {
        videoChannelFilter.addEventListener('change', () => {
            loadAllVideos();
        });
    }
});
