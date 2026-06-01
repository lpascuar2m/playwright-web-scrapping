import { chromium } from 'playwright';
import { writeFile, utils } from 'xlsx';
import { existsSync, mkdirSync } from 'fs';
import path from 'path';
import url from 'url';

const __rootDir = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__rootDir);

const excelPath = path.join(__dirname, 'excel', 'books.xlsx');

if(!existsSync(excelPath)) {
    mkdirSync(path.dirname(excelPath), { recursive: true });
}

type Books = {
    title: string;
    price: number;
    rating: number;
}
async function scrapeBooks() {
    const browser = await chromium.launch({ headless: false });
    const page = await browser.newPage();

    await page.goto("https://books.toscrape.com/?utm_source=chatgpt.com")

    const books: Books[] = [];
    
    while (true) {
        const bookPage = await page.evaluate(() => {    
            const ratingMap: Record<string, number> = {
                'One': 1,
                'Two': 2,
                'Three': 3,
                'Four': 4,
                'Five': 5
            };
    
            const bookElements = document.querySelectorAll('.product_pod');
            return Array.from(bookElements).map(book => {
                const title = book.querySelector('h3 > a')?.getAttribute('title') ?? 'Unknown Title';
                const price = book.querySelector('.product_price > p.price_color')?.textContent?.replace('£', '') ?? '0.00';
                const rating = book.querySelector('.star-rating')?.classList[1] ?? 0;
    
    
                return { title, price: Number(price), rating: ratingMap[rating] };
            })
        })

        books.push(...bookPage);

        const nextPage = await page.locator('li.next > a');

        if(!(await nextPage.count())) {
            console.log('No more pages to scrape');
            break;
        }

        await Promise.all([
            page.waitForLoadState('networkidle'),
            nextPage.click(),
        ]);
    }
    
    const worksheet = utils.json_to_sheet(books);
    const workbook = utils.book_new();

    utils.book_append_sheet(workbook, worksheet, 'Books');
    writeFile(workbook, excelPath);

    console.log(`Total books scraped: ${books.length}\n`);
    console.log('Books scraped and saved to books.xlsx');
    
    await browser.close();
}

scrapeBooks().catch(console.error);