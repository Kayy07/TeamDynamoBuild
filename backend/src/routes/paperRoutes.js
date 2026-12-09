const express = require("express");
const cassandra = require("cassandra-driver");
const { client } = require("../config/database");
const { requireAuth } = require("../middleware/authMiddleware");
const { paperService } = require("../services/paperService");

const router = express.Router();

// POST /api/papers
router.post("/", requireAuth, async (req, res, next) => {

    try {

        const paper = await paperService.createPaper(
            req.user.user_id,
            req.body
        );

        return res.status(201).json({
            message: "Research paper created successfully",
            paper
        });

    } catch (error) {

        next(error);
    }
});

// GET /api/papers/:id
router.get("/:id", async (req, res) => {
    let paperId;

    try {
        paperId = cassandra.types.Uuid.fromString(
            req.params.id
        );
    } catch {
        return res.status(400).json({
            error: "Invalid paper ID"
        });
    }

    try {
        const query = `
            SELECT * FROM papers_by_id
            WHERE paper_id = ?
        `;

        const result = await client.execute(
            query,
            [paperId],
            { prepare: true }
        );

        if (result.rowLength === 0) {
            return res.status(404).json({
                error: "Paper not found"
            });
        }

        res.json(result.first());

    } catch (error) {
        console.error(error);
        res.status(500).json({
            error: "Database error"
        });
    }
});

// GET /api/papers/:id/files
router.get("/:id/files", async (req, res) => {
    let paperId;

    try {
        paperId = cassandra.types.Uuid.fromString(req.params.id);
    } catch {
        return res.status(400).json({
            error: "Invalid paper ID"
        });
    }

    try {
        const result = await client.execute(
            `SELECT file_id, 
                file_role,
                original_filename,
                content_type,
                file_size,
                uploaded_at
             FROM files_by_paper
             WHERE paper_id = ?`,
            [paperId],
            { prepare: true }
        );

        return res.json(
            result.rows.map(file => ({
                file_id: file.file_id.toString(),
                file_role: file.file_role,
                original_filename: file.original_filename,
                content_type: file.content_type,
                file_size: file.file_size == null
                    ? null
                    : Number(file.file_size.toString()),
                uploaded_at: file.uploaded_at
            }))
        );
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            error: "Unable to retrieve paper files"
        });
    }
});

// POST /api/papers
router.post("/", requireAuth, async (req, res, next) => {
    try {
        const {
            title,
            abstract,
            doi
        } = req.body ?? {};

        if (
            typeof title !== "string" ||
            !title.trim()
        ) {
            return res.status(400).json({
                error: "Paper title is required"
            });
        }

        const paperId = cassandra.types.Uuid.random();
        const userId = req.user.user_id;
        const uploadedAt = new Date();

        const paperTitle = title.trim();
        const normalizedTitle = paperTitle.toLowerCase();

        const queries = [
            {
                query: `
                    INSERT INTO papers_by_id (
                        paper_id,
                        title,
                        abstract,
                        doi,
                        uploaded_by,
                        uploaded_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                `,
                params: [
                    paperId,
                    paperTitle,
                    abstract ?? null,
                    doi ?? null,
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
                        doi
                    )
                    VALUES (?, ?, ?, ?, ?)
                `,
                params: [
                    normalizedTitle,
                    paperId,
                    paperTitle,
                    abstract ?? null,
                    doi ?? null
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

        await client.batch(queries, {
            prepare: true,
            logged: true
        });

        return res.status(201).json({
            message: "Research paper created",
            paper_id: paperId.toString(),
            title: paperTitle
        });

    } catch (error) {
        next(error);
    }
});

// POST /api/papers/:id/files
router.post("/:id/files", requireAuth, async (req, res) => {
    let paperId;
    let fileId;

    try {
        paperId = cassandra.types.Uuid.fromString(
            req.params.id
        );
        fileId = cassandra.types.Uuid.fromString(
            req.body.file_id
        );
    } catch {
        return res.status(400).json({
            error: "Invalid paper or file ID"
        });
    }

    const allowedRoles = [
        "primary_pdf",
        "supplementary_material"
    ];

    const fileRole = req.body.file_role;

    if (!allowedRoles.includes(fileRole)) {
        return res.status(400).json({
            error: "Invalid file role"
        });
    }

    try {
        const paperResult = await client.execute(
            `SELECT paper_id, 
                uploaded_by 
            FROM papers_by_id 
            WHERE paper_id = ?`,
            [paperId],
            { prepare: true }
        );

        const fileResult = await client.execute(
            `SELECT file_id, 
                uploaded_by, 
                original_filename, 
                content_type, 
                file_size, 
                uploaded_at 
            FROM files_by_id 
            WHERE file_id = ?`,
            [fileId],
            { prepare: true }
        );

        if (!paperResult.rowLength || !fileResult.rowLength) {
            return res.status(404).json({
                error: "Paper or file not found"
            });
        }

        const userId = req.user.user_id.toString();

        const paper = paperResult.first();
        const file = fileResult.first();

        //Verify ownership of the paper and file
        if (paper.uploaded_by?.toString() !== userId || file.uploaded_by?.toString() !== userId) {
            return res.status(403).json({
                error: "You do not own this paper or file"
            });
        }

        await client.execute(
            `INSERT INTO files_by_paper (
                paper_id, 
                file_id, 
                file_role,
                original_filename,
                content_type,
                file_size,
                uploaded_at
            )
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                paperId, 
                fileId, 
                fileRole, 
                file.original_filename, 
                file.content_type, 
                file.file_size, 
                file.uploaded_at
            ],
            { prepare: true }
        );

        return res.status(201).json({
            message: "File associated with paper"
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            error: "Unable to associate file"
        });
    }
});

module.exports = router;