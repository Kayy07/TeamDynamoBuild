const { client } = require("../config/database");

async function searchAuthors(searchTerm) {
    const normalized = searchTerm.trim().toLowerCase();

    const result = await client.execute(
        `SELECT author_id,
                author_name,
                affiliation,
                orcid
         FROM authors_by_name
         WHERE author_name_normalized = ?
         LIMIT 50`,
        [normalized],
        { prepare: true }
    );

    return result.rows;
}

async function searchPapers(searchTerm) {
    const normalized = searchTerm.trim().toLowerCase();

    const result = await client.execute(
        `SELECT paper_id,
                title,
                abstract,
                doi,
                publication_date
         FROM papers_by_title
         WHERE title_normalized = ?
         LIMIT 50`,
        [normalized],
        { prepare: true }
    );

    return result.rows;
}

async function searchUsers(searchTerm) {
    const normalized = searchTerm.trim().toLowerCase();

    const result = await client.execute(
        `SELECT user_id, username
         FROM users_by_username
         WHERE username = ?`,
        [normalized],
        { prepare: true }
    );

    return result.rows;
}

async function searchAll(searchTerm) {
    const [authors, papers, users] = await Promise.all([
        searchAuthors(searchTerm),
        searchPapers(searchTerm),
        searchUsers(searchTerm)
    ]);

    return {
        authors,
        papers,
        users
    };
}

module.exports = {
    searchAuthors,
    searchPapers,
    searchUsers,
    searchAll
};