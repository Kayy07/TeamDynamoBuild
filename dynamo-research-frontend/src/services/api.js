export class ApiClient {
    async handleResponse(response) {

        const data = await response.json().catch(() => null)

        if (!response.ok) {

            const error = new Error(
                data?.error ||
                `Request failed (${response.status})`
            );

            error.status = response.status

            throw error
        }

        if (data === null) {
            throw new Error('Invalid response from server')
        }

        return data
    }

    async request(url, options = {}) {
        const response = await fetch(url, {
            credentials: "include",
            ...options
        });

        return this.handleResponse(response)
    }

    async authRequest(endpoint, method, body) {

        return this.request(`/api/auth/${endpoint}`, {
            method,
            headers: {
                'Content-Type': 'application/json'
            },
            ...(body ? {
                body: JSON.stringify(body)
            } : {})
        });
    }
}

// Handles research file operations
export class FileService {

    constructor(apiClient) {
        this.apiClient = apiClient;
    }

    uploadFile(file) {
        const formData = new FormData()

        formData.append('file', file)

        return this.apiClient.request('/api/files', {
            method: 'POST',
            body: formData
        });
    }

    getPaperFiles(paperId) {

        return this.apiClient.request(
            `/api/papers/${paperId}/files`,
        );
    }
}

// Handles searching for research papers
export class SearchService {

    constructor(apiClient) {
        this.apiClient = apiClient;
    }

    searchResearch(query, type = 'all') {
        const params = new URLSearchParams({
            q: query,
            type
        });

        return this.apiClient.request(
            `/api/search?${params.toString()}`
        );
    }
}

// Handles authentication-related API requests
export class AuthenticationService {

    constructor(apiClient) {
        this.apiClient = apiClient;
    }

    registerUser(username, email, password) {
        return this.apiClient.authRequest('register', 'POST', {
            username,
            email,
            password
        });
    }

    loginUser(email, password) {
        return this.apiClient.authRequest('login', 'POST', {
            email,
            password
        });
    }

    logoutUser() {
        return this.apiClient.authRequest('logout', 'POST')
    }

    getCurrentUser() {
        return this.apiClient.authRequest('me', 'GET')
    }

}

// Handles research paper operations
export class ResearchPaperService {

    constructor(apiClient) {
        this.apiClient = apiClient;
    }

    createPaper(paperData) {

        return this.apiClient.request(
            '/api/papers',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },

                body: JSON.stringify(paperData)
            });
    }

    getPaper(paperId) {

        return this.apiClient.request(
            `/api/papers/${paperId}`
        );

    }

}

export const apiClient = new ApiClient();
export const authenticationService = new AuthenticationService(apiClient);
export const fileService = new FileService(apiClient);
export const searchService = new SearchService(apiClient);
export const researchPaperService = new ResearchPaperService(apiClient);

// Keep existing function exports used by other components (temporary)
export function registerUser(username, email, password) {
    return authenticationService.registerUser(
        username,
        email,
        password
    );
}

export function loginUser(email, password) {
    return authenticationService.loginUser(
        email,
        password
    );
}

export function logoutUser() {
    return authenticationService.logoutUser();
}

export function getCurrentUser() {
    return authenticationService.getCurrentUser();
}

export function uploadFile(file) {
    return fileService.uploadFile(file);
}

export function getPaperFiles(paperId) {
    return fileService.getPaperFiles(paperId);
}

export function searchResearch(query, type = 'all') {
    return searchService.searchResearch(query, type);
}

export function createPaper(paperData) {
    return researchPaperService.createPaper(paperData);
}

export function getPaper(paperId) {
    return researchPaperService.getPaper(paperId);
}
