# Part 2: Client Scenarios

## 1. Form says "Thank you" but some requests never reach staff

I would first trace the form submission from the moment a user clicks Submit to
the point where staff receive the request. I would check whether the request is
saved correctly in the database, and whether the email notification or webhook
completed, using the server logs for errors. I would change the process so the
success message only appears after the request has been saved, and add alerts
for failed submissions so a request is flagged instead of disappearing silently.

## 2. Leads dropped by half, traffic looks the same

First I would verify that form submissions and conversion tracking are still
working, because sometimes leads appear to drop when tracking broke. Second, I
would submit test inquiries on different devices and browsers and follow them
through the form, the database and the notification. Third, I would compare
conversion rates by traffic source, device and campaign, and review recent
website and form changes. This order separates a tracking problem from a
technical failure or a real decline before making marketing changes.

## 3. Daily 5 PM email of missed calls not called back

I would build it as a Cloudflare Worker with a cron trigger that calls the phone
system's API and sends the report through an email API such as Resend. It would
run every day at 5 PM in the business timezone, retrieve the day's calls from
the phone system, and list each missed inbound call that has no successful
outbound call to the same number afterwards. The report would show the caller's
number, call time and callback status. The email would go out every day, even
when there are no missed calls, so a missing email always means the job failed.
I would also log every run and alert if no run is logged by 5:15 PM.

## 4. Claude suggests turning off Row Level Security

I would not disable RLS just to make something work, because it is what stops
users from reading records they are not allowed to see. Instead I would find
the real cause: whether the correct policy exists for that operation, whether
the user is authenticated with the expected role, and whether the request uses
the correct key or session. If a policy is wrong, I would fix it with the least
permissions necessary rather than removing security entirely.