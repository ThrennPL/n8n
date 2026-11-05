# Test Pipeline dla AI Newsletter (proc_002_ai_newsletter v1.1.0)
# Walidacja bazy danych PostgreSQL, deduplikacji, feedów, taksonomii oraz API Dashboardu

$ErrorActionPreference = "Stop"
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " [AI NEWSLETTER TEST PIPELINE] Walidacja Fazy 04 Development" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

$testFailures = 0

# TEST 1: Walidacja tabel PostgreSQL w kontenerze deals-postgres
Write-Host "`n>>> [TEST 1] Weryfikacja bazy danych PostgreSQL (4 tabele)..." -ForegroundColor Yellow
try {
    $t1 = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT to_regclass('public.newsletter_articles');") -join "").Trim()
    $t2 = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT to_regclass('public.newsletter_editions');") -join "").Trim()
    $t3 = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT to_regclass('public.newsletter_categories');") -join "").Trim()
    $t4 = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT to_regclass('public.newsletter_feeds');") -join "").Trim()

    if ($t1 -eq "newsletter_articles" -and $t2 -eq "newsletter_editions" -and $t3 -eq "newsletter_categories" -and $t4 -eq "newsletter_feeds") {
        Write-Host " - Tabele 'newsletter_articles', 'editions', 'categories' i 'feeds' istnieja w PostgreSQL [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Brak wymaganych tabel w PostgreSQL [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Blad polaczenia z kontenerem PostgreSQL: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 2: Liczba zaimportowanych feedów i kategorii
Write-Host "`n>>> [TEST 2] Weryfikacja migracji z Google Sheets..." -ForegroundColor Yellow
try {
    $catRaw = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT count(*) FROM newsletter_categories;") -join "").Trim()
    $feedRaw = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT count(*) FROM newsletter_feeds;") -join "").Trim()

    $catCount = [int]$catRaw
    $feedCount = [int]$feedRaw

    if ($catCount -ge 10 -and $feedCount -ge 9) {
        Write-Host " - Pomyślnie zaimportowano $catCount kategorii oraz $feedCount kanałów RSS [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Zbyt mała liczba zaimportowanych wierszy: kategorie=$catCount, feedy=$feedCount [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd weryfikacji danych: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 3: Deduplikacja URL w PostgreSQL (ON CONFLICT DO NOTHING)
Write-Host "`n>>> [TEST 3] Atomowa deduplikacja URL w PostgreSQL..." -ForegroundColor Yellow
try {
    $uniqueLink = "https://example.com/test-article-" + (Get-Random -Maximum 999999)
    $title = "Test Deep Tech Architecture Article"
    
    $insertSql = "INSERT INTO newsletter_articles (link, title, content, feed_name, category, relevance_score, ai_reasoning, status) VALUES ('$uniqueLink', '$title', 'Sample content', 'TestFeed', 'AI', 9, 'Top quality', 'APPROVED');"
    docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -c "$insertSql" | Out-Null
    
    $dupSql = "INSERT INTO newsletter_articles (link, title, content, feed_name, category, relevance_score, ai_reasoning, status) VALUES ('$uniqueLink', '$title', 'Sample content', 'TestFeed', 'AI', 9, 'Top quality', 'APPROVED') ON CONFLICT (link) DO NOTHING;"
    docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -c "$dupSql" | Out-Null
    
    $countRes = ((docker exec -i deals-postgres psql -U n8n_deals -d deals_radar -t -c "SELECT count(*) FROM newsletter_articles WHERE link = '$uniqueLink';") -join "").Trim()
    
    if ($countRes -eq "1") {
        Write-Host " - Deduplikacja dziala bezblednie (ON CONFLICT zachowal dokladnie 1 rekord) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Oczekiwano 1 rekordu, otrzymano: $countRes [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Blad testu deduplikacji: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 4: Weryfikacja API Dashboardu w Tools Dashboard Hub
Write-Host "`n>>> [TEST 4] Weryfikacja API Dashboardu..." -ForegroundColor Yellow
try {
    $feedsApi = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/feeds"
    $statsApi = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/stats"
    if ($feedsApi.Count -ge 9 -and $statsApi.total -ge 1) {
        Write-Host " - API /feeds i /stats odpowiada prawidlowo ($($feedsApi.Count) feedów) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - API zwróciło nieoczekiwane dane [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd połączenia z API Dashboardu: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 5: Weryfikacja Healthcheck API (BL-06 / T-B9)
Write-Host "`n>>> [TEST 5] Weryfikacja Healthcheck API (BL-06: T-B9)..." -ForegroundColor Yellow
try {
    $singleTest = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/feeds/2/test" -Method POST
    if ($singleTest.success -eq $true -and $singleTest.feed.http_status -eq 200 -and $singleTest.check.isXml -eq $true) {
        Write-Host " - Test pojedynczego feeda zaliczony (HTTP 200, time: $($singleTest.feed.response_time_ms)ms) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Błąd testu pojedynczego feeda [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd wywołania API healthcheck: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 6: Weryfikacja Source Efficiency Analytics API (BL-07 / T-B10)
Write-Host "`n>>> [TEST 6] Weryfikacja Source Efficiency Analytics API (BL-07: T-B10)..." -ForegroundColor Yellow
try {
    $analytics = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/analytics/sources" -Method GET
    if ($analytics.summary.total_articles -ge 100 -and $analytics.sources.Count -ge 9) {
        Write-Host " - API analityki źródeł zaliczone (artykułów: $($analytics.summary.total_articles), feedów: $($analytics.sources.Count), global rate: $($analytics.summary.global_acceptance_rate)%) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - API analityki zwróciło niepełne dane [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd wywołania API analityki źródeł: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 7: Weryfikacja Bulk Article Status API (BL-05 / T-B11)
Write-Host "`n>>> [TEST 7] Weryfikacja Bulk Article Status API (BL-05: T-B11)..." -ForegroundColor Yellow
try {
    $bulkBody = @{
        ids = @(1, 3)
        status = "REJECTED"
    } | ConvertTo-Json

    $bulkRes = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/articles/bulk-status" -Method POST -ContentType "application/json" -Body $bulkBody
    if ($bulkRes.success -eq $true -and $bulkRes.updated_count -ge 1 -and $bulkRes.status -eq "REJECTED") {
        Write-Host " - API masowej zmiany statusu zaliczone (zaktualizowano $($bulkRes.updated_count) rekordów) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Błąd odpowiedzi API bulk-status [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd wywołania API bulk-status: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 8: Weryfikacja Server-side Pagination API (BL-09: T-B1b)
Write-Host "`n>>> [TEST 8] Weryfikacja Server-side Pagination API (BL-09: T-B1b)..." -ForegroundColor Yellow
try {
    $pageRes = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/articles?status=APPROVED&min_score=8&limit=10&page=2" -Method GET
    if ($pageRes.total -gt 0 -and $pageRes.page -eq 2 -and $pageRes.limit -eq 10 -and $pageRes.total_pages -gt 1 -and $pageRes.items.Count -eq 10) {
        Write-Host " - API stronicowania zaliczone (total: $($pageRes.total), strona: $($pageRes.page)/$($pageRes.total_pages), elementów na stronie: $($pageRes.items.Count)) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Nieoczekiwana struktura stronicowania w API /articles [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd wywołania API stronicowania: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# TEST 9: Weryfikacja Metadanych Kart Artykułów (BL-10: T-B1c)
Write-Host "`n>>> [TEST 9] Weryfikacja Metadanych Kart Artykułów (BL-10: T-B1c)..." -ForegroundColor Yellow
try {
    $cardsRes = Invoke-RestMethod -Uri "http://localhost:8080/api/proc_002_ai_newsletter/articles?status=APPROVED&limit=10&page=1" -Method GET
    $reasonCount = ($cardsRes.items | Where-Object { $_.ai_reasoning -and $_.ai_reasoning.Trim().Length -gt 0 }).Count
    $contentCount = ($cardsRes.items | Where-Object { $_.content -and $_.content.Trim().Length -gt 0 }).Count

    if ($cardsRes.items.Count -gt 0 -and $reasonCount -ge 1 -and $contentCount -ge 1) {
        Write-Host " - Metadane kart poprawne (artykuły z ai_reasoning: $reasonCount, z content: $contentCount) [PASS]" -ForegroundColor Green
    } else {
        Write-Host " - Brak pól ai_reasoning lub content w pobranych artykułach [FAIL]" -ForegroundColor Red
        $testFailures++
    }
} catch {
    Write-Host " - Błąd weryfikacji metadanych kart: $_ [FAIL]" -ForegroundColor Red
    $testFailures++
}

# PODSUMOWANIE
Write-Host ""
if ($testFailures -eq 0) {
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host " [SUKCES] Wszystkie testy potoku Fazy 04 zakonczone powodzeniem!" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
    exit 0
} else {
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host " [BLAD] Liczba niezaliczonych testow: $testFailures" -ForegroundColor Red
    Write-Host "==========================================================" -ForegroundColor Red
    exit 1
}
