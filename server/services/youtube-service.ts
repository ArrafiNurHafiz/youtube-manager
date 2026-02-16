import { google, youtube_v3 } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import fs from 'fs';
import dotenv from 'dotenv';
import { channelDB, videoDB } from '../database';

dotenv.config();

const youtube = google.youtube('v3');

export class YoutubeService {
    private oauth2Client: OAuth2Client;

    constructor() {
        this.oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );
    }

    // Generate OAuth URL
    getAuthUrl(): string {
        const scopes = [
            'https://www.googleapis.com/auth/youtube.upload',
            'https://www.googleapis.com/auth/youtube.readonly',
            'https://www.googleapis.com/auth/youtube.force-ssl',
            'https://www.googleapis.com/auth/youtubepartner'
        ];

        return this.oauth2Client.generateAuthUrl({
            access_type: 'offline',
            scope: scopes,
            prompt: 'consent'
        });
    }

    // Exchange authorization code for tokens
    async getTokensFromCode(code: string) {
        const { tokens } = await this.oauth2Client.getToken(code);
        return tokens;
    }

    // Set credentials for OAuth client
    setCredentials(channelId: string) {
        const channel: any = channelDB.getById(channelId);
        if (!channel) {
            throw new Error('Channel not found');
        }

        this.oauth2Client.setCredentials({
            access_token: channel.access_token,
            refresh_token: channel.refresh_token,
            expiry_date: channel.token_expiry
        });

        // Auto-refresh token if expired
        this.oauth2Client.on('tokens', (tokens) => {
            if (tokens.refresh_token) {
                channelDB.updateTokens(
                    channelId,
                    tokens.access_token!,
                    tokens.refresh_token,
                    tokens.expiry_date!
                );
            }
        });

        return this.oauth2Client;
    }

    // Get channel information
    async getChannelInfo(auth: OAuth2Client) {
        const response = await youtube.channels.list({
            auth,
            part: ['snippet', 'statistics', 'contentDetails'],
            mine: true
        });

        return response.data.items?.[0];
    }

    // Upload video
    async uploadVideo(
        channelId: string,
        filePath: string,
        metadata: {
            title: string;
            description: string;
            tags?: string[];
            categoryId?: string;
            privacyStatus?: 'public' | 'private' | 'unlisted';
        },
        onProgress?: (progress: number) => void
    ): Promise<string> {
        const auth = this.setCredentials(channelId);

        const fileSize = fs.statSync(filePath).size;
        let uploadedBytes = 0;

        const response = await youtube.videos.insert({
            auth,
            part: ['snippet', 'status'],
            requestBody: {
                snippet: {
                    title: metadata.title,
                    description: metadata.description,
                    tags: metadata.tags || [],
                    categoryId: metadata.categoryId || '22'
                },
                status: {
                    privacyStatus: metadata.privacyStatus || 'private'
                }
            },
            media: {
                body: fs.createReadStream(filePath)
            }
        }, {
            onUploadProgress: (evt) => {
                uploadedBytes = evt.bytesRead;
                const progress = Math.round((uploadedBytes / fileSize) * 100);
                if (onProgress) {
                    onProgress(progress);
                }
            }
        });

        return response.data.id!;
    }

    // Get channel videos
    async getChannelVideos(channelId: string, maxResults: number = 50) {
        const auth = this.setCredentials(channelId);

        const response = await youtube.search.list({
            auth,
            part: ['snippet'],
            forMine: true,
            type: ['video'],
            maxResults,
            order: 'date'
        });

        return response.data.items || [];
    }

    // Get video statistics
    async getVideoStats(channelId: string, videoId: string) {
        const auth = this.setCredentials(channelId);

        const response = await youtube.videos.list({
            auth,
            part: ['statistics', 'snippet', 'contentDetails', 'status'],
            id: [videoId]
        });

        return response.data.items?.[0];
    }

    // Get channel analytics
    async getChannelAnalytics(channelId: string) {
        const auth = this.setCredentials(channelId);

        const response = await youtube.channels.list({
            auth,
            part: ['statistics', 'snippet'],
            mine: true
        });

        const channel = response.data.items?.[0];
        if (!channel) return null;

        return {
            subscriberCount: parseInt(channel.statistics?.subscriberCount || '0'),
            videoCount: parseInt(channel.statistics?.videoCount || '0'),
            viewCount: parseInt(channel.statistics?.viewCount || '0'),
            thumbnailUrl: channel.snippet?.thumbnails?.high?.url || '',
            title: channel.snippet?.title || ''
        };
    }

    // Update video metadata
    async updateVideo(
        channelId: string,
        videoId: string,
        updates: {
            title?: string;
            description?: string;
            tags?: string[];
            categoryId?: string;
            privacyStatus?: 'public' | 'private' | 'unlisted';
        }
    ) {
        const auth = this.setCredentials(channelId);

        const response = await youtube.videos.update({
            auth,
            part: ['snippet', 'status'],
            requestBody: {
                id: videoId,
                snippet: updates.title || updates.description || updates.tags ? {
                    title: updates.title,
                    description: updates.description,
                    tags: updates.tags,
                    categoryId: updates.categoryId
                } : undefined,
                status: updates.privacyStatus ? {
                    privacyStatus: updates.privacyStatus
                } : undefined
            }
        });

        return response.data;
    }

    // Delete video
    async deleteVideo(channelId: string, videoId: string) {
        const auth = this.setCredentials(channelId);

        await youtube.videos.delete({
            auth,
            id: videoId
        });

        return true;
    }

    // Set thumbnail
    async setThumbnail(channelId: string, videoId: string, thumbnailPath: string) {
        const auth = this.setCredentials(channelId);

        const response = await youtube.thumbnails.set({
            auth,
            videoId,
            media: {
                body: fs.createReadStream(thumbnailPath)
            }
        });

        return response.data;
    }
}

export default new YoutubeService();
