'use server';
/**
 * @fileOverview Analyzes user financial data to generate a financial health score and personalized tips.
 *
 * - analyzeFinancials - A function that takes financial data and returns an analysis.
 * - FinancialAnalysisInput - The input type for the analyzeFinancials function.
 * - FinancialAnalysisOutput - The return type for the analyzeFinancials function.
 */

import {ai} from '@/ai/ai-instance';
import {z} from 'genkit';
import type { Transaction, Budget, Goal } from '@/types'; // Assuming types are defined here
import Handlebars from 'handlebars'; // Import Handlebars directly for helpers

// --- Register Handlebars Helpers ---
// Register helpers *before* defining the prompt that uses them.
// REMOVED: 'gt' helper registration as it caused errors and is replaced by pre-calculation.
// Handlebars.registerHelper('gt', function (a: number, b: number) {
//   // Ensure both are numbers before comparing
//   return typeof a === 'number' && typeof b === 'number' && a > b;
// });

Handlebars.registerHelper('lt', function (a: number, b: number) {
    return typeof a === 'number' && typeof b === 'number' && a < b;
});

Handlebars.registerHelper('eq', function (a: any, b: any) {
    return a === b;
});

// Removed the calculateProgress Handlebars helper as it will be pre-calculated.
// Handlebars.registerHelper('calculateProgress', function (current: number, target: number) {
//     if (typeof current !== 'number' || typeof target !== 'number' || target <= 0) {
//         return 0;
//     }
//     const progress = Math.min(Math.max((current / target) * 100, 0), 100);
//     return progress.toFixed(0);
// });


// --- Define Zod Schemas for Input and Output ---

// Simplified Transaction for input - passing only essential fields
const InputTransactionSchema = z.object({
  amount: z.number().describe("Transaction amount (positive for income, negative for expense)"),
  category: z.string().describe("Transaction category"),
  date: z.string().describe("Transaction date (ISO format recommended)"), // Use string for simpler serialization
});

// Simplified Budget for input
const InputBudgetSchema = z.object({
  category: z.string().describe("Budget category"),
  limit: z.number().describe("Budget limit for the period"),
  spent: z.number().optional().describe("Amount spent against this budget in the current period"),
  period: z.string().describe("Budget period (e.g., monthly, weekly)"),
  isOverBudget: z.boolean().optional().describe("Flag indicating if spending exceeded the limit for this budget period"), // Added flag
});

// Simplified Goal for input - Added progressPercentage field
const InputGoalSchema = z.object({
  title: z.string().describe("Goal title"),
  targetAmount: z.number().describe("Target amount for the goal"),
  currentAmount: z.number().describe("Current amount saved towards the goal"),
  deadline: z.string().optional().describe("Optional goal deadline (ISO format recommended)"),
  progressPercentage: z.number().optional().describe("Pre-calculated progress percentage towards the goal (0-100)."), // Added pre-calculated progress
});


const FinancialAnalysisInputSchema = z.object({
  recentTransactions: z.array(InputTransactionSchema).optional().describe("List of recent transactions (e.g., last 30 days or 20 transactions). Prioritize expenses."),
  monthlySummary: z.object({
      income: z.number().describe("Total income for the current month"),
      expenses: z.number().describe("Total expenses for the current month"),
  }).describe("Summary of income and expenses for the current month."),
  budgets: z.array(InputBudgetSchema).optional().describe("List of user-defined budgets with spending data for the current period."),
  goals: z.array(InputGoalSchema).optional().describe("List of user's financial goals."),
  totalBalance: z.number().optional().describe("User's current overall balance, if available."),
});
export type FinancialAnalysisInput = z.infer<typeof FinancialAnalysisInputSchema>;


const FinancialAnalysisOutputSchema = z.object({
  financialScore: z.number().min(0).max(10).describe("A score from 0 to 10 representing overall financial health based on the provided data. Higher is better."),
  scoreReasoning: z.string().describe("A brief (1-2 sentences) explanation for the calculated score, highlighting key positive or negative factors."),
  personalizedTips: z.array(z.string()).max(5).describe("A list of 3-5 actionable and personalized financial tips based *only* on the provided data (transactions, budgets, goals, summary). Tips should be specific and relevant to the user's situation."),
});
export type FinancialAnalysisOutput = z.infer<typeof FinancialAnalysisOutputSchema>;

// Exported wrapper function
export async function analyzeFinancials(input: FinancialAnalysisInput): Promise<FinancialAnalysisOutput> {
  console.log("analyzeFinancials (Wrapper): Function called with input:", {
      hasTransactions: !!input.recentTransactions?.length,
      numTransactions: input.recentTransactions?.length ?? 0,
      monthlySummary: input.monthlySummary,
      hasBudgets: !!input.budgets?.length,
      numBudgets: input.budgets?.length ?? 0,
      hasGoals: !!input.goals?.length,
      numGoals: input.goals?.length ?? 0,
      hasBalance: input.totalBalance !== undefined,
      balanceValue: input.totalBalance,
  });

  // Basic validation: Ensure some meaningful data is present
  const hasMeaningfulData = input.monthlySummary?.income > 0 || input.monthlySummary?.expenses > 0 ||
                            (input.recentTransactions && input.recentTransactions.length > 0) ||
                            (input.budgets && input.budgets.length > 0) ||
                            (input.goals && input.goals.length > 0);

  if (!hasMeaningfulData) {
      console.warn("analyzeFinancials (Wrapper): Insufficient meaningful data for analysis. Returning default.");
      // Return a default "unable to analyze" response
      return {
          financialScore: 0,
          scoreReasoning: "Not enough data provided to perform a financial analysis.",
          personalizedTips: ["Add transactions, budgets, or goals to get insights."],
      };
  }

  try {
    console.log("analyzeFinancials (Wrapper): Invoking analyzeFinancialsFlow...");
    // Pre-calculate goal progress before passing to the flow
    const inputWithPrecalculatedGoals = {
        ...input,
        goals: input.goals?.map(goal => {
            const progress = (goal.targetAmount > 0)
                ? Math.min(Math.max((goal.currentAmount / goal.targetAmount) * 100, 0), 100)
                : 0;
            return {
                ...goal,
                progressPercentage: parseFloat(progress.toFixed(0)), // Add calculated percentage
            };
        }),
    };


    const result = await analyzeFinancialsFlow(inputWithPrecalculatedGoals);
    console.log("analyzeFinancials (Wrapper): Flow execution successful. Result:", result);
    // Ensure result conforms to schema, although the flow should ideally handle this
    if (typeof result.financialScore !== 'number' || typeof result.scoreReasoning !== 'string' || !Array.isArray(result.personalizedTips)) {
        console.error("analyzeFinancials (Wrapper): Flow returned unexpected format. Returning error response.");
        return {
            financialScore: 0,
            scoreReasoning: "Analysis result was in an unexpected format.",
            personalizedTips: ["Could not process analysis results. Please try again later."],
        };
    }
    return result;
  } catch (error: any) { // Catch any error from the flow
      console.error("analyzeFinancials (Wrapper): Error executing analyzeFinancialsFlow. Error Details:", error);
      // Return a structured error response, potentially including some error info if safe
       return {
          financialScore: 0,
          scoreReasoning: `An error occurred during financial analysis: ${error.message || 'Unknown error'}.`, // Include error message
          personalizedTips: ["Could not generate tips due to an internal error. Please try again later."],
      };
  }
}


// Define the Prompt
const prompt = ai.definePrompt({
  name: 'financialAnalyzerPrompt',
  input: { schema: FinancialAnalysisInputSchema }, // Use the schema that includes progressPercentage
  output: { schema: FinancialAnalysisOutputSchema },
  prompt: `You are a helpful financial assistant for the Zayrah app. Analyze the following financial data for a user and provide a financial health score (0-10) and 3-5 personalized, actionable tips.

RULES:
- Calculate a 'financialScore' between 0 (poor) and 10 (excellent). Base this score ONLY on the provided data, considering factors like:
    - Income vs. expenses ratio (from monthly summary). Positive savings potential increases the score.
    - Spending patterns in recent transactions (high spending in non-essential categories like 'Dining Out', 'Entertainment', 'Shopping' might lower score).
    - Adherence to budgets (is 'isOverBudget' true? Lower score if overspending. Lower score slightly if budgets exist but spending data is missing/N/A).
    - Progress towards financial goals (is the user saving effectively? Active progress increases score). Lack of goals might slightly lower the score.
    - Consider total balance if provided, but prioritize cash flow (income vs expense), budget adherence, and goal progress.
- Provide a concise 'scoreReasoning' (1-2 sentences) explaining the main factors influencing the score. Be specific (e.g., "Score reflects good income-to-expense ratio but notes overspending in the 'Shopping' budget." or "Score is lower due to high expenses compared to income and lack of budget tracking.").
- Generate 3-5 'personalizedTips'. These tips MUST be:
    - Directly derived ONLY from the provided data (transactions, budgets, goals, summary). Do not invent external factors or assume information not present.
    - Actionable and specific (e.g., "Consider reducing spending on 'Dining Out' - recent transactions show $X spent" or "Allocate $Y more towards your 'Vacation' goal based on your current savings rate").
    - Relevant to the user's specific situation (e.g., if they have a 'Debt Payment' budget/goal, suggest strategies based on their data).
    - If a budget has 'isOverBudget' as true, suggest reviewing that specific budget category.
    - If income significantly exceeds expenses and goals are being met, suggest considering increasing goal contributions or setting new goals (like investing, if goals exist).
    - If no budgets or goals are set, strongly suggest creating some to improve financial tracking.
    - Avoid generic advice like "save more money". Be specific based on *their* data.
- Format the output strictly according to the defined JSON output schema. Ensure the score is a number and tips is an array of strings.

USER FINANCIAL DATA:

Monthly Summary (Income: {{monthlySummary.income}}, Expenses: {{monthlySummary.expenses}})

{{#if totalBalance}}
Current Total Balance: {{totalBalance}}
{{/if}}

{{#if recentTransactions}}
Recent Transactions (last {{recentTransactions.length}}):
{{#each recentTransactions}}
- {{date}}: {{category}} - Amount: {{amount}}
{{/each}}
{{else}}
No recent transaction data provided.
{{/if}}

{{#if budgets}}
Budgets (Current Period):
{{#each budgets}}
- Category: {{category}}, Limit: {{limit}}, Spent: {{#if spent}}{{spent}}{{else}}N/A{{/if}}, Period: {{period}} {{#if isOverBudget}} **(Over Budget)**{{/if}} {{#unless spent}} (Spending data unavailable){{/unless}}
{{/each}}
{{else}}
No budget data provided. Suggest setting budgets.
{{/if}}

{{#if goals}}
Financial Goals:
{{#each goals}}
- Title: {{title}}, Target: {{targetAmount}}, Current: {{currentAmount}} {{#if deadline}}(Deadline: {{deadline}}){{/if}} (Progress: {{progressPercentage}}%)
{{/each}}
{{else}}
No financial goals set. Suggest setting goals.
{{/if}}

Provide the analysis in the required JSON format.
`,
});

// Define the Flow
const analyzeFinancialsFlow = ai.defineFlow<
  typeof FinancialAnalysisInputSchema,
  typeof FinancialAnalysisOutputSchema
>(
  {
    name: 'analyzeFinancialsFlow',
    inputSchema: FinancialAnalysisInputSchema, // Use the schema that includes progressPercentage
    outputSchema: FinancialAnalysisOutputSchema,
  },
  async (input) => {
    console.log("analyzeFinancialsFlow (Internal): Executing with validated input.");
    // Avoid logging potentially sensitive PII in production if input contains it.
    // console.log("analyzeFinancialsFlow (Internal): Input for prompt:", JSON.stringify(input, null, 2));

    try {
        const { output } = await prompt(input); // Call the prompt with the input that now includes pre-calculated progressPercentage

        console.log("analyzeFinancialsFlow (Internal): Prompt execution raw output:", JSON.stringify(output)); // Log the raw output

        if (!output) {
            console.error("analyzeFinancialsFlow (Internal): Prompt returned null or undefined output.");
            throw new Error("AI analysis failed to return output.");
        }

         // Basic validation of the output structure
         // Use safe navigation and typeof checks
         if (typeof output?.financialScore !== 'number' ||
             !Array.isArray(output?.personalizedTips) ||
             typeof output?.scoreReasoning !== 'string') {
             console.error("analyzeFinancialsFlow (Internal): AI output structure is invalid or missing required fields.", output);
             throw new Error(`AI analysis returned invalid output format. Score type: ${typeof output?.financialScore}, Reasoning type: ${typeof output?.scoreReasoning}, Tips is array: ${Array.isArray(output?.personalizedTips)}`);
         }

         // Validate tips array contents
         if (output.personalizedTips.some(tip => typeof tip !== 'string')) {
              console.error("analyzeFinancialsFlow (Internal): AI output contains non-string tips.", output.personalizedTips);
              throw new Error("AI analysis returned invalid tips format (non-string elements found).");
         }

          // Clamp score just in case it's outside the 0-10 range
         const clampedScore = Math.max(0, Math.min(10, output.financialScore));
         if (clampedScore !== output.financialScore) {
            console.warn(`analyzeFinancialsFlow (Internal): AI returned score ${output.financialScore} outside range 0-10. Clamping to ${clampedScore}.`);
         }

        const validatedOutput = {
            ...output,
            financialScore: clampedScore,
        }

        console.log("analyzeFinancialsFlow (Internal): Prompt execution successful, output validated and clamped.");
        return validatedOutput; // Return the validated and potentially clamped output

    } catch (promptError: any) {
         // Log the full error object for better debugging
         console.error("analyzeFinancialsFlow (Internal): Error during prompt execution. Error Details:", promptError);
         // Re-throw a more informative error to be caught by the wrapper function
         throw new Error(`AI prompt execution failed: ${promptError.message || 'Unknown prompt error'}`);
    }
  }
);

// No need to register helpers again here, they are registered at the top.
