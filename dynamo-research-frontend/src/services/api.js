async function handleResponse(response) {

    const data = await response.json().catch(() => null)

    if (!response.ok) {

        const error = new Error(
            data?.error ||
            `Request failed (${response.status})`
        )

        error.status = response.status

        throw error
    }

    if (data === null) {
        throw new Error('Invalid response from server')
    }

    return data
}

// Upload a research file
export async function uploadFile(file) {

    const formData = new FormData()

    formData.append('file', file)

    const response = await fetch('/api/files', {
        method: 'POST',
        credentials: 'include',
        body: formData
    })

    return handleResponse(response)
}

// Retrieve files associated with a paper
export async function getPaperFiles(paperId) {

    const response = await fetch(
        `/api/papers/${paperId}/files`,
        {
            credentials: 'include'
        }
    )

    return handleResponse(response)
}

export async function searchResearch(query, type = 'all') {
    const params = new URLSearchParams({
        q: query,
        type
    })

    const response = await fetch(
        `/api/search?${params.toString()}`,
        {
            credentials: 'include'
        }
    )

    return handleResponse(response)
}

// Authentication requests
async function authRequest(endpoint, method, body) {

    const response = await fetch(`/api/auth/${endpoint}`, {
        method,
        credentials: 'include',

        headers: {
            'Content-Type': 'application/json'
        },

        ...(body ? {
            body: JSON.stringify(body)
        } : {})
    })

    return handleResponse(response)
}

export function registerUser(username, email, password) {

    return authRequest('register', 'POST', {
        username,
        email,
        password
    })
}

export function loginUser(email, password) {

    return authRequest('login', 'POST', {
        email,
        password
    })
}

export function logoutUser() {

    return authRequest('logout', 'POST')
}

export function getCurrentUser() {

    return authRequest('me', 'GET')
}

// Create a research paper
export async function createPaper(paperData) {

    const response = await fetch('/api/papers', {
        method: 'POST',
        credentials: 'include',

        headers: {
            'Content-Type': 'application/json'
        },

        body: JSON.stringify(paperData)
    })

    return handleResponse(response)
}

// Retrieve a research paper
export async function getPaper(paperId) {

    const response = await fetch(
        `/api/papers/${paperId}`,
        {
            credentials: 'include'
        }
    )

    return handleResponse(response)
}