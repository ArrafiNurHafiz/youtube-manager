// Analytics Module

let analyticsChart = null;

// Load analytics
async function loadAnalytics() {
    const analyticsContent = document.getElementById('analyticsContent');

    if (channels.length === 0) {
        analyticsContent.innerHTML = `
      <div class="empty-state">
        <p>Tambahkan channel terlebih dahulu untuk melihat analytics</p>
      </div>
    `;
        return;
    }

    analyticsContent.innerHTML = '<div class="spinner"></div>';

    try {
        // Fetch analytics for all channels
        const analyticsData = await Promise.all(
            channels.map(async (channel) => {
                const response = await fetch(`/api/channels/${channel.channel_id}/analytics`);
                const data = await response.json();
                return {
                    channelName: channel.channel_name,
                    ...data
                };
            })
        );

        // Render analytics cards
        analyticsContent.innerHTML = `
      <div class="stats-grid mb-3">
        ${analyticsData.map((data, index) => `
          <div class="card fade-in" style="animation-delay: ${index * 0.1}s;">
            <div style="display: flex; align-items: center; gap: 1rem; margin-bottom: 1rem;">
              <img src="${data.thumbnailUrl}" alt="${data.channelName}" 
                   style="width: 48px; height: 48px; border-radius: 50%; border: 2px solid var(--primary);">
              <div>
                <h3 style="font-size: 1.125rem; font-weight: 700; margin-bottom: 0.25rem;">
                  ${data.channelName}
                </h3>
                <p style="color: var(--text-secondary); font-size: 0.875rem;">
                  ${data.title}
                </p>
              </div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem;">
              <div>
                <div style="font-size: 1.5rem; font-weight: 800; color: var(--primary);">
                  ${formatNumber(data.subscriberCount)}
                </div>
                <div style="color: var(--text-secondary); font-size: 0.75rem; text-transform: uppercase;">
                  Subscribers
                </div>
              </div>
              
              <div>
                <div style="font-size: 1.5rem; font-weight: 800; color: var(--success);">
                  ${formatNumber(data.viewCount)}
                </div>
                <div style="color: var(--text-secondary); font-size: 0.75rem; text-transform: uppercase;">
                  Views
                </div>
              </div>
              
              <div>
                <div style="font-size: 1.5rem; font-weight: 800; color: var(--info);">
                  ${formatNumber(data.videoCount)}
                </div>
                <div style="color: var(--text-secondary); font-size: 0.75rem; text-transform: uppercase;">
                  Videos
                </div>
              </div>
            </div>
          </div>
        `).join('')}
      </div>
      
      <div class="card mt-3">
        <div class="card-header">
          <h2 class="card-title">Channel Comparison</h2>
        </div>
        <canvas id="analyticsChart" style="max-height: 400px;"></canvas>
      </div>
    `;

        // Create comparison chart
        createComparisonChart(analyticsData);
    } catch (error) {
        console.error('Error loading analytics:', error);
        analyticsContent.innerHTML = `
      <div class="empty-state text-error">
        <p>Gagal memuat analytics</p>
      </div>
    `;
    }
}

// Create comparison chart using Chart.js
function createComparisonChart(analyticsData) {
    const ctx = document.getElementById('analyticsChart');

    if (!ctx) return;

    // Destroy existing chart
    if (analyticsChart) {
        analyticsChart.destroy();
    }

    const labels = analyticsData.map(d => d.channelName);

    analyticsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Subscribers',
                    data: analyticsData.map(d => d.subscriberCount),
                    backgroundColor: 'rgba(255, 0, 0, 0.7)',
                    borderColor: 'rgba(255, 0, 0, 1)',
                    borderWidth: 2,
                    borderRadius: 8
                },
                {
                    label: 'Total Views',
                    data: analyticsData.map(d => d.viewCount),
                    backgroundColor: 'rgba(0, 200, 83, 0.7)',
                    borderColor: 'rgba(0, 200, 83, 1)',
                    borderWidth: 2,
                    borderRadius: 8
                },
                {
                    label: 'Total Videos',
                    data: analyticsData.map(d => d.videoCount),
                    backgroundColor: 'rgba(41, 121, 255, 0.7)',
                    borderColor: 'rgba(41, 121, 255, 1)',
                    borderWidth: 2,
                    borderRadius: 8
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'top',
                    labels: {
                        color: '#FFFFFF',
                        font: {
                            size: 14,
                            family: 'Inter',
                            weight: '600'
                        },
                        padding: 15
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(26, 26, 26, 0.95)',
                    titleColor: '#FFFFFF',
                    bodyColor: '#AAAAAA',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 12,
                    cornerRadius: 8,
                    callbacks: {
                        label: function (context) {
                            let label = context.dataset.label || '';
                            if (label) {
                                label += ': ';
                            }
                            label += formatNumber(context.parsed.y);
                            return label;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                        borderColor: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#AAAAAA',
                        font: {
                            size: 12,
                            family: 'Inter'
                        }
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                        borderColor: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#AAAAAA',
                        font: {
                            size: 12,
                            family: 'Inter'
                        },
                        callback: function (value) {
                            return formatNumber(value);
                        }
                    }
                }
            }
        }
    });
}
