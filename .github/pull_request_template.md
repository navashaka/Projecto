# Pull Request – AI-Based Accounting Software

## 1. Pull Request Information

- **Module:** (Frontend / Backend / HR / Accounting / GL / Authentication)
- **Developer Name:**
- **Task / Issue ID:**
- **Source Branch:**
- **Target Branch:** develop
- **PR Type:** Feature / Bug Fix / Refactoring / Database / Security / Documentation

## 2. Description of Changes

**What changes have been implemented?**

Describe the functionality, bug fix or technical improvement.

**Why is this change required?**

Explain the business or technical requirement.

## 3. Implementation Checklist

- [ ] Followed the approved project architecture.
- [ ] Followed naming conventions and coding standards.
- [ ] Used reusable components/functions wherever applicable.
- [ ] Avoided duplicate or unnecessary code.
- [ ] No unrelated changes included.
- [ ] No hardcoded credentials, passwords or API keys.
- [ ] Environment variables used for sensitive configuration.
- [ ] No unnecessary dependencies added.

## 4. Frontend Checklist

Applicable to frontend changes:

- [ ] UI follows the approved design and standards.
- [ ] Form validation implemented.
- [ ] API integration implemented correctly.
- [ ] Loading and error states handled.
- [ ] Proper state management implemented.
- [ ] Responsive layout verified.
- [ ] No unnecessary console logs.
- [ ] Accessibility considered.

## 5. Backend / API Checklist

Applicable to backend changes:

- [ ] API follows REST conventions.
- [ ] Request validation implemented.
- [ ] Backend business validations implemented.
- [ ] Proper HTTP status codes returned.
- [ ] Exception handling implemented.
- [ ] Authentication and authorization verified.
- [ ] No sensitive information exposed in API responses.
- [ ] API documentation updated where required.

## 6. Database Checklist

Applicable to database changes:

- [ ] Database schema follows approved design.
- [ ] Primary and foreign keys verified.
- [ ] Constraints and indexes reviewed.
- [ ] Migration scripts included.
- [ ] Migration tested successfully.
- [ ] Rollback strategy considered.
- [ ] No production data modified manually.

## 7. Accounting / Financial Logic Checklist

Applicable to accounting and payroll changes:

- [ ] Debit and credit validation implemented.
- [ ] Journal entry debit and credit totals verified.
- [ ] Financial calculations use appropriate decimal precision.
- [ ] Rounding rules verified.
- [ ] Ledger posting logic verified.
- [ ] Payroll calculations tested where applicable.
- [ ] Database transactions handled correctly.
- [ ] Audit trail maintained.
- [ ] Financial data integrity verified.

## 8. AI Integration Checklist

Applicable to AI-related changes:

- [ ] AI-generated output is validated before use.
- [ ] AI responses are not directly trusted for financial postings.
- [ ] Sensitive financial information is protected.
- [ ] API keys and secrets are stored securely.
- [ ] Error handling and fallback mechanisms implemented.
- [ ] AI outputs are traceable where required.
- [ ] Human approval required for sensitive financial operations.

## 9. Security Checklist

- [ ] Input validation implemented.
- [ ] Role-based access control verified.
- [ ] Unauthorized access prevented.
- [ ] SQL injection risks considered.
- [ ] Sensitive data protected.
- [ ] No secrets committed to Git.
- [ ] Tenant/data isolation verified where applicable.

## 10. Testing Checklist

- [ ] Unit tests written or updated.
- [ ] Integration tests completed.
- [ ] API testing completed.
- [ ] Frontend functionality tested.
- [ ] Database changes tested.
- [ ] Existing functionality verified.
- [ ] All automated tests passed.
- [ ] No known critical bugs introduced.

## 11. AI Coding Assistant Disclosure

- [ ] No AI coding assistant used.
- [ ] AI coding assistant used; generated code reviewed and tested.
- [ ] AI-generated code has been checked for security and correctness.

**AI tools used (if applicable):**

**What was manually verified?**

## 12. Screenshots / API Evidence

Attach screenshots, API responses or relevant test evidence where applicable.

## 13. Known Issues / Limitations

Mention any known issues, pending work or technical limitations.

## 14. Reviewer Checklist

- [ ] Code follows project architecture.
- [ ] Code quality and readability verified.
- [ ] Business logic verified.
- [ ] Security implications reviewed.
- [ ] Database changes reviewed where applicable.
- [ ] Tests reviewed and passing.
- [ ] No unnecessary code or files included.
- [ ] Documentation updated where required.

## 15. Final Approval

**Reviewer Comments:**

**Approval Status:**
- [ ] Approved
- [ ] Changes Requested
- [ ] Rejected

**Ready to Merge:** Yes / No

---

**Team Rule:** No direct commits to protected branches. All changes must be submitted through Pull Requests, reviewed, approved and validated through automated checks before merging.
