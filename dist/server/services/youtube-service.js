"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.YoutubeService = void 0;
const googleapis_1 = require("googleapis");
const fs_1 = __importDefault(require("fs"));
const dotenv_1 = __importDefault(require("dotenv"));
const database_1 = require("../database");
dotenv_1.default.config();
const youtube = googleapis_1.google.youtube('v3');
class YoutubeService {
    constructor() {
        this.oauth2Client = new googleapis_1.google.auth.OAuth2(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, process.env.GOOGLE_REDIRECT_URI);
    }
    // Generate OAuth URL
    getAuthUrl() {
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
    async getTokensFromCode(code) {
        const { tokens } = await this.oauth2Client.getToken(code);
        return tokens;
    }
    // Set credentials for OAuth client
    setCredentials(channelId) {
        const channel = database_1.channelDB.getById(channelId);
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
                database_1.channelDB.updateTokens(channelId, tokens.access_token, tokens.refresh_token, tokens.expiry_date);
            }
        });
        return this.oauth2Client;
    }
    // Get channel information
    async getChannelInfo(auth) {
        const response = await youtube.channels.list({
            auth,
            part: ['snippet', 'statistics', 'contentDetails'],
            mine: true
        });
        return response.data.items?.[0];
    }
    // Upload video
    async uploadVideo(channelId, filePath, metadata, onProgress) {
        const auth = this.setCredentials(channelId);
        const fileSize = fs_1.default.statSync(filePath).size;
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
                body: fs_1.default.createReadStream(filePath)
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
        return response.data.id;
    }
    // Get channel videos
    async getChannelVideos(channelId, maxResults = 50) {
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
    async getVideoStats(channelId, videoId) {
        const auth = this.setCredentials(channelId);
        const response = await youtube.videos.list({
            auth,
            part: ['statistics', 'snippet', 'contentDetails', 'status'],
            id: [videoId]
        });
        return response.data.items?.[0];
    }
    // Get channel analytics
    async getChannelAnalytics(channelId) {
        const auth = this.setCredentials(channelId);
        const response = await youtube.channels.list({
            auth,
            part: ['statistics', 'snippet'],
            mine: true
        });
        const channel = response.data.items?.[0];
        if (!channel)
            return null;
        return {
            subscriberCount: parseInt(channel.statistics?.subscriberCount || '0'),
            videoCount: parseInt(channel.statistics?.videoCount || '0'),
            viewCount: parseInt(channel.statistics?.viewCount || '0'),
            thumbnailUrl: channel.snippet?.thumbnails?.high?.url || '',
            title: channel.snippet?.title || ''
        };
    }
    // Update video metadata
    async updateVideo(channelId, videoId, updates) {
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
    async deleteVideo(channelId, videoId) {
        const auth = this.setCredentials(channelId);
        await youtube.videos.delete({
            auth,
            id: videoId
        });
        return true;
    }
    // Set thumbnail
    async setThumbnail(channelId, videoId, thumbnailPath) {
        const auth = this.setCredentials(channelId);
        const response = await youtube.thumbnails.set({
            auth,
            videoId,
            media: {
                body: fs_1.default.createReadStream(thumbnailPath)
            }
        });
        return response.data;
    }
}
exports.YoutubeService = YoutubeService;
exports.default = new YoutubeService();
