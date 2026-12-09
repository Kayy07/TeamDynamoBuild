const { client } = require("../config/database");

async function getUserPapers(userId) {
    const query = `
        SELECT * FROM papers_by_user
        WHERE user_id = ?
    `;

    const result = await client.execute(
        query,
        [userId],
        { prepare: true }
    );

    return result.rows;
}

async function getUserArtifacts(userId) {
    const query = `
        SELECT * FROM artifacts_by_user
        WHERE user_id = ?
    `;

    const result = await client.execute(
        query,
        [userId],
        { prepare: true }
    );

    return result.rows;
}

module.exports = {
    getUserPapers,
    getUserArtifacts
};