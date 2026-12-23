<?php

namespace App\Tests\Catalog;

use App\Catalog\Catalog;
use PHPUnit\Framework\TestCase;

final class CatalogTest extends TestCase
{
    private Catalog $catalog;

    protected function setUp(): void
    {
        $this->catalog = new Catalog(\dirname(__DIR__, 2).'/data/catalog.json');
    }

    public function testEveryProductReferencesKnownFinishesAndLine(): void
    {
        $finishes = array_keys($this->catalog->finishes());
        $lines = array_column($this->catalog->lines(), 'slug');

        foreach ($this->catalog->products() as $p) {
            self::assertContains($p['line'], $lines, $p['slug']);
            self::assertSame([], array_diff($p['finishes'], $finishes), $p['slug']);
            self::assertGreaterThan(0, $p['price']);
        }
    }

    public function testEveryLineLeadsToAProduct(): void
    {
        foreach ($this->catalog->lines() as $line) {
            self::assertNotNull($this->catalog->product($line['lead']));
        }
    }

    public function testUnknownProductIsNull(): void
    {
        self::assertNull($this->catalog->product('nope'));
    }

    public function testDistancesAreMeasuredFromTunis(): void
    {
        $km = array_column($this->catalog->destinations(), 'km', 'code');

        self::assertSame(0, $km['TUN']);
        self::assertEqualsWithDelta(1480, $km['CDG'], 40);
        self::assertGreaterThan($km['HND'], $km['SYD']);
    }
}
