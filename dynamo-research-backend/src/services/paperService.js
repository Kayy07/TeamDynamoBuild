const cassandra = require("cassandra-driver");
const { client } = require("../config/database");

class PaperService {

    constructor(databaseClient) {
        this.client = databaseClient;
    }

    // Create a new research paper
    async createPaper(userId, paperData) {

        const {
            title,
            abstract,
            doi,
            publication_date
        } = paperData ?? {};

        // Validate and normalize paper information
        const paperTitle = this.validateTitle(title);

        const paperAbstract = this.validateOptionalText(
            abstract, "Abstract", 20000
        );

        const paperDoi = this.validateOptionalText(
            doi, "DOI", 500
        );

        const publicationDate = this.validateDate(
            publication_date
        );

        const paperId = cassandra.types.Uuid.random();

        const uploadedAt = new Date();

        const normalizedTitle = paperTitle.toLowerCase();

        // Insert paper information into lookup tables
        const queries = [
            {
                query: `
                    INSERT INTO papers_by_id (
                        paper_id,
                        title,
                        abstract,
                        doi,
                        publication_date,
                        uploaded_by,
                        uploaded_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                `,
                params: [
                    paperId,
                    paperTitle,
                    paperAbstract,
                    paperDoi,
                    publicationDate,
                    userId,
                    uploadedAt
                ]
            },
            {
                query: `
                    INSERT INTO papers_by_title (
                        title_normalized,
                        paper_id,
                        title,
                        abstract,
                        doi,
                        publication_date
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                `,
                params: [
                    normalizedTitle,
                    paperId,
                    paperTitle,
                    paperAbstract,
                    paperDoi,
                    publicationDate
                ]
            },
            {
                query: `
                    INSERT INTO papers_by_user (
                        user_id,
                        paper_id,
                        title,
                        uploaded_at
                    )
                    VALUES (?, ?, ?, ?)
                `,
                params: [
                    userId,
                    paperId,
                    paperTitle,
                    uploadedAt
                ]
            }
        ];

        await this.client.batch(queries, {
            prepare: true,
            logged: true
        });

        return {
            paper_id: paperId.toString(),
            title: paperTitle,
            abstract: paperAbstract,
            doi: paperDoi,
            publication_date: publicationDate
                ? publicationDate.toString()
                : null,
            uploaded_by: userId.toString(),
            uploaded_at: uploadedAt
        };
    }

    // Validate the required paper title
    validateTitle(title) {

        if (
            typeof title !== "string" ||
            !title.trim() ||
            title.trim().length > 500
        ) {
            throw this.createError(
                "Paper title must contain 1-500 characters",
                400
            );
        }

        return title.trim();
    }

    // Validate optional text fields
    validateOptionalText(value, fieldName, maxLength) {

        if (value == null) {
            return null;
        }

        if (
            typeof value !== "string" ||
            value.trim().length > maxLength
        ) {
            throw this.createError(
                `Invalid ${fieldName}`,
                400
            );
        }

        return value.trim() || null;
    }

    // Convert publication date to ScyllaDB DATE
    validateDate(value) {

        if (value == null || value === "") {
            return null;
        }

        if (
            typeof value !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(value)
        ) {
            throw this.createError(
                "Publication date must use YYYY-MM-DD",
                400
            );
        }

        const date = new Date(`${value}T00:00:00Z`);

        if (
            Number.isNaN(date.getTime()) ||
            date.toISOString().slice(0, 10) !== value
        ) {
            throw this.createError(
                "Invalid publication date",
                400
            );
        }

        return cassandra.types.LocalDate.fromString(value);
    }

    // Create an HTTP-compatible service error
    createError(message, status) {

        const error = new Error(message);

        error.status = status;

        return error;
    }
}

module.exports = {
    PaperService,
    paperService: new PaperService(client)
};