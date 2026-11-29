# Software Engineering & Testing Lab Report

**Course Code:** CSE ####  
**Course Title:** Software Engineering and Software Testing Lab  
**Lab Experiment:** 08  
**Lab Title:** Applying Risk Management  

---

### Student & Submission Details
- **Student Name:** ________________________
- **Student ID:** __________________________
- **Section / Group:** ______________________
- **Department:** Department of Computer Science & Engineering
- **University:** __________________________
- **Submitted To:** ________________________
- **Date of Submission:** ___________________

---

### 1. Objective
To apply knowledge of Risk Management on the project titled **“ScholarshipConnect BD”**.

---

### 2. Theory

#### 2.1 What is Risk Management?
In simple words, **Risk** means a problem that may happen in the future and cause damage to our project. It has two main parts:
1. **Likelihood (Chance):** How likely the problem is to happen.
2. **Impact (Harm):** How much damage it causes if it happens.

$$\text{Risk} = \text{Chance of Problem} \times \text{Harm Caused}$$

**Risk Management** is the organized process where we look for problems early, measure how dangerous they are, make good plans to stop them, and watch our system continuously so we can react fast if something goes wrong.

#### 2.2 Procedure of Risk Management
Risk management follows four simple and clear steps:

1. **Risk Identification:**  
   We look at every part of our project (servers, databases, login system, payments, and external services) and write down what can go wrong before the problem actually appears.

2. **Risk Analysis and Evaluation:**  
   We check two things for each risk:
   - How likely is it to happen? (Scale of 1 to 5)
   - How big is the damage? (Scale of 1 to 5)  
   Then we multiply both numbers to find the risk score. Problems with higher scores get our attention first.

3. **Risk Planning and Mitigation:**  
   We make two types of plans:
   - **Proactive Plan (Prevention):** Steps we take right now to stop the problem from happening.
   - **Reactive Plan (Backup Plan):** Steps we take immediately if the problem happens anyway.

4. **Risk Monitoring and Control:**  
   We watch our servers, check error logs, and track daily activities to see if any risk is rising, and we update our safety plans regularly.

---

### 3. List of Possible Risks of “ScholarshipConnect BD”

Here are the real risks we face in our project **ScholarshipConnect BD**, written in simple words, present tense, and a natural human tone:

#### 3.1 Technical Risks

1. **AI Service Stops Working Suddenly**  
   - **What happens:** We use external AI engines like Groq and Gemini to write SOPs and answer chat questions. Sometimes these providers face downtime or hit usage limits. When this happens, our users cannot generate their SOP documents.  
   - **Our Plan:** We connect three different AI providers in a chain. If the first provider stops responding, our code automatically sends the request to the second provider within seconds. We also save common answers in a fast cache.

2. **Database Slows Down During Application Deadlines**  
   - **What happens:** When big international scholarship deadlines arrive, thousands of students visit our app at the exact same hour to search for scholarships. This heavy traffic creates many database requests at once and slows down page loading.  
   - **Our Plan:** We save public scholarship pages on edge servers, add smart indexes to search tables, and reuse database connections so our server stays fast.

3. **Secret Security Keys Leak by Mistake**  
   - **What happens:** We use secret service keys to talk to Firebase and manage user accounts. If a developer accidentally pushes these secret keys to a public GitHub repository, bad actors can access user records.  
   - **Our Plan:** We never put secret files into Git. We store keys only in secure environment variables, use automated tools that block secret keys during git commit, and keep a fast rotation plan ready.

4. **Private Student Documents Leak to Others**  
   - **What happens:** Students upload private papers like passport copies, academic marksheets, and bank certificates into our Document Vault. If our URL check is weak, one student might guess a link and see another student's private documents.  
   - **Our Plan:** We strictly check user identity before every file view. We also make sure every file link works only for 5 minutes and store files with strong encryption.

5. **Push Notifications Fail to Reach Phones**  
   - **What happens:** We send deadline reminders to phones using Firebase Cloud Messaging. Sometimes old phone operating systems or background battery savers block our notification messages. As a result, students miss important update alerts.  
   - **Our Plan:** We show clear notification badges inside the app when the student opens it, and we send an email copy for critical deadline reminders.

6. **Screen Looks Broken on Some Phone Sizes**  
   - **What happens:** We build both an Expo mobile app and a Next.js web portal. Small phone screens or different Android versions sometimes break text boxes or overlap buttons.  
   - **Our Plan:** We test our app screens on both Android and web browsers with flexible layout rules before releasing any update.

---

#### 3.2 Business & Operational Risks

7. **Student Pays but Pro Account Does Not Activate**  
   - **What happens:** A student pays money for the Pro plan through bKash, Nagad, or card. If their phone network drops before the bank confirms the payment to our server, the student loses money but the account stays Free. This breaks user trust quickly.  
   - **Our Plan:** If the bank reply drops, our background worker automatically checks the payment status with the payment gateway after 60 seconds. We also give students a simple "Check Status" button where they can paste their transaction ID to get verified immediately.

8. **Users Post Fake Scholarships to Scam Students**  
   - **What happens:** Bad users or fake study agencies post false scholarships that ask students for processing fees or cash advance.  
   - **Our Plan:** We do not publish community posts directly. Every new scholarship post stays hidden until our team reviews it. Our system also blocks suspicious words like "send money" or "guaranteed visa" automatically.

9. **People Post Spam and Harassing Comments in Forums**  
   - **What happens:** Our community forum and chat allow students to talk to each other. Spammers can flood the chat with junk advertisements, external links, or rude messages.  
   - **Our Plan:** We filter bad words automatically, limit how many messages a new account can send per minute, and let students flag bad comments with one tap.

10. **Fake Mentors Trick Students for Money**  
    - **What happens:** Someone creates a profile claiming to be an alumni or scholarship winner from a famous university and charges students money for fake guidance sessions.  
    - **Our Plan:** We check student ID cards, university email addresses, or admission letters before giving any mentor a verified badge. Unverified accounts cannot charge any fee.

11. **AI Gives Wrong Information or Copied SOP Text**  
    - **What happens:** AI models sometimes make up false rules (like saying IELTS is mandatory when the university waives it) or generate the same text for multiple students. This can cause scholarship rejection.  
    - **Our Plan:** We give the AI clear facts from official university guidelines, ask students to write their real personal stories, and show a clear note telling students to double-check with the official university website.

12. **Wrong Timezone Makes Students Miss Deadlines**  
    - **What happens:** A foreign scholarship deadline closes at 11:59 PM in Japan (JST) or Germany (CET). If a student thinks it is Bangladesh time (BST), they submit their application hours late and get rejected.  
    - **Our Plan:** We store every deadline in universal time (UTC) and show two clear clocks side-by-side on the screen: Local Bangladesh Time and Foreign Target Country Time, along with a live countdown timer.

---

### 4. Risk Table for “ScholarshipConnect BD”

The following table presents the identified risks, their categories, likelihood (probability), impact, and the **RMMM Plan** (Risk Mitigation, Monitoring, and Management) using clear and simple language:

| Risk Number | Risk Description | Risk Category | Probability of Risk | Impact of Risk | Possible RMMM (Mitigation, Monitoring, Management) |
| :---: | :--- | :--- | :---: | :---: | :--- |
| **R1** | **AI Service Stops Working**<br>External AI services (like Groq or Gemini) go down or hit rate limits, so students cannot generate SOPs. | Technical | Moderate (40%) | High | **Mitigation:** Connect multiple AI providers in a chain.<br>**Monitoring:** Track response errors from the AI APIs.<br>**Management:** Switch automatically to the backup AI provider and show offline templates if all fail. |
| **R2** | **Database Slows Down Under Heavy Traffic**<br>Thousands of students visit the app at the same time on application deadline day, making page load slow. | Technical | High (65%) | High | **Mitigation:** Cache popular scholarship pages and keep indexes on search columns.<br>**Monitoring:** Check server response time and database connection pool size.<br>**Management:** Restart worker pools and temporarily serve cached search results. |
| **R3** | **Secret Keys Leak to Git**<br>Developers accidentally upload private Firebase or database keys to a public GitHub repository. | Technical | Low (10%) | Critical | **Mitigation:** Store all secrets only in private environment variables and use git-ignore.<br>**Monitoring:** Run automated git scanners before each commit to catch secret keys.<br>**Management:** Revoke leaked keys right away and generate new ones within 15 minutes. |
| **R4** | **Private Student Documents Leak**<br>Students upload private papers like marksheets and passports, and a weak link check allows others to view them. | Technical | Low (15%) | Critical | **Mitigation:** Check user identity on every file request and make file links expire in 5 minutes.<br>**Monitoring:** Review server file access logs for strange download patterns.<br>**Management:** Block compromised links at once and notify affected students. |
| **R5** | **Push Notifications Do Not Deliver**<br>Phone battery savers or old mobile systems block Firebase push messages, so students miss deadlines. | Technical | Moderate (35%) | Moderate | **Mitigation:** Send an email copy for important deadlines and keep an in-app notice board.<br>**Monitoring:** Check message delivery success rates in Firebase Console.<br>**Management:** Show unread alerts as bright badges when the student opens the app. |
| **R6** | **Layout Breaks on Different Phone Screens**<br>Different phone display sizes and web browsers distort buttons, input fields, or text. | Technical | Moderate (30%) | Low | **Mitigation:** Use flexible responsive styles and test on real devices.<br>**Monitoring:** Collect screen rendering errors from mobile crash tools.<br>**Management:** Push quick styling fixes via over-the-air updates. |
| **R7** | **Payment Drops During Pro Upgrade**<br>A student pays through bKash or Nagad, but network disconnects before our server confirms it. | Business | Moderate (35%) | High | **Mitigation:** Keep unique transaction IDs and run an automatic status check after 60 seconds.<br>**Monitoring:** Alert the admin when payments stay pending for more than 15 minutes.<br>**Management:** Provide a "Check Status" button where students paste their TrxID to unlock Pro immediately. |
| **R8** | **Fake Scholarship Posts and Scams**<br>Scammers post fake scholarships asking students for processing fees or cash advance. | Business | Moderate (45%) | High | **Mitigation:** Keep all new community posts hidden until an admin reviews them.<br>**Monitoring:** Run an automatic word filter to catch words like "send fee" or "guaranteed visa".<br>**Management:** Delete the fake post instantly and ban the scammer account. |
| **R9** | **Forum Spam and Harassing Comments**<br>Spammers and bad users flood community chat rooms with spam links or abusive comments. | Business | High (50%) | Moderate | **Mitigation:** Block abusive words automatically and limit how fast a new user can send messages.<br>**Monitoring:** Watch user report counts on community posts.<br>**Management:** Hide flagged messages automatically when 3 or more users report them. |
| **R10** | **Fake Mentors Trick Students**<br>Users create fake profiles pretending to be alumni from top universities and ask for mentorship fees. | Business | Low (20%) | High | **Mitigation:** Require student ID or university email proof before giving a verified mentor badge.<br>**Monitoring:** Check new mentor signups manually.<br>**Management:** Prevent unverified mentors from charging fees and remove fake profiles. |
| **R11** | **AI Gives Wrong or Copied SOP Text**<br>AI invents wrong admission rules or creates identical SOP paragraphs for different students. | Business | Moderate (35%) | High | **Mitigation:** Supply verified scholarship rules in the prompt and ask students for their real personal stories.<br>**Monitoring:** Review student feedback on AI SOP quality.<br>**Management:** Show a clear notice telling students to verify details with the official university site. |
| **R12** | **Timezone Confusion Causes Missed Deadlines**<br>Students confuse foreign deadline time (like JST or CET) with Bangladesh time (BST) and submit late. | Business | Moderate (40%) | High | **Mitigation:** Save all deadlines in UTC and show both Bangladesh Time and Foreign Local Time on the screen.<br>**Monitoring:** Send reminder alerts 24 hours and 6 hours before the deadline closes.<br>**Management:** Show a live countdown timer on every scholarship detail page. |

---

### 5. Conclusion
This lab provided a clear understanding of risk management in software engineering and demonstrated how to identify risks and apply risk management for a real-life project.
