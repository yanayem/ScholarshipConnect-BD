# n8n Test Report

- **Command:** `python -m unittest n8n.tests.test_workflows -v`
- **Result:** **Ran 1 test in 0.001s — OK**
- **Verified:** All 4 workflow JSON files parse cleanly, contain required `name`/`nodes`/`connections`, default to `active: false`, and contain no hardcoded secrets.
- **Limitation:** Live Docker Compose container execution was not run in this environment; workflows are ready for import into `n8nio/n8n:1.76.1`.
