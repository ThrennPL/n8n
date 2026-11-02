# Sonda źródeł okazji
$sources = @(
    @{ Name = "Pepper Nowe"; Url = "https://www.pepper.pl/rss/nowe" },
    @{ Name = "Pepper Gorace"; Url = "https://www.pepper.pl/rss/gorace" },
    @{ Name = "MyDealz RSS"; Url = "https://www.mydealz.de/rss" },
    @{ Name = "MyDealz Hot"; Url = "https://www.mydealz.de/rss/hot" },
    @{ Name = "HotUKDeals RSS"; Url = "https://www.hotukdeals.com/rss" },
    @{ Name = "Reddit BuildAPCSales RSS"; Url = "https://www.reddit.com/r/buildapcsales/new.rss" },
    @{ Name = "Reddit LocalLLaMA RSS"; Url = "https://www.reddit.com/r/LocalLLaMA/new.rss" },
    @{ Name = "Reddit ChatGPT RSS"; Url = "https://www.reddit.com/r/ChatGPT/new.rss" },
    @{ Name = "Reddit LocalLLaMA JSON"; Url = "https://www.reddit.com/r/LocalLLaMA/new.json?limit=5" }
)

$browserHeaders = @{ 
    "User-Agent" = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
    "Accept" = "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8"
    "Accept-Language" = "en-US,en;q=0.9,pl;q=0.8"
}

foreach ($src in $sources) {
    try {
        $res = Invoke-WebRequest -Uri $src.Url -Headers $browserHeaders -TimeoutSec 10 -UseBasicParsing
        Write-Host "[OK] $($src.Name) -> $($res.StatusCode) (Length: $($res.RawContentLength))" -ForegroundColor Green
    } catch {
        Write-Host "[WARN] $($src.Name) -> $($_.Exception.Message)" -ForegroundColor Yellow
    }
}
