<?php

namespace App\Catalog;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Read-only access to data/catalog.json, the single source for the pages,
 * the JSON API, order totals and the 3D models.
 */
final class Catalog
{
    /** @var array<string, mixed>|null */
    private ?array $data = null;

    public function __construct(
        #[Autowire('%kernel.project_dir%/data/catalog.json')]
        private readonly string $file,
    ) {
    }

    /** @return array<string, mixed> */
    public function all(): array
    {
        return $this->data ??= json_decode((string) file_get_contents($this->file), true, 512, \JSON_THROW_ON_ERROR);
    }

    /** @return list<array<string, mixed>> */
    public function products(): array
    {
        return $this->all()['products'];
    }

    /** @return array<string, mixed>|null */
    public function product(string $slug): ?array
    {
        foreach ($this->products() as $product) {
            if ($product['slug'] === $slug) {
                return $product;
            }
        }

        return null;
    }

    /** @return list<array<string, mixed>> */
    public function lines(): array
    {
        return $this->all()['lines'];
    }

    /** @return array<string, array<string, string>> */
    public function finishes(): array
    {
        return $this->all()['finishes'];
    }

    /**
     * Destinations with their great-circle distance from the home airport.
     *
     * @return list<array<string, mixed>>
     */
    public function destinations(): array
    {
        $all = $this->all()['destinations'];
        $home = array_values(array_filter($all, static fn (array $d): bool => $d['home'] ?? false))[0];

        return array_map(
            static fn (array $d): array => $d + ['km' => self::distance($home, $d)],
            $all,
        );
    }

    /**
     * @param array<string, mixed> $a
     * @param array<string, mixed> $b
     */
    private static function distance(array $a, array $b): int
    {
        $dLat = deg2rad($b['lat'] - $a['lat']);
        $dLon = deg2rad($b['lon'] - $a['lon']);
        $h = sin($dLat / 2) ** 2 + cos(deg2rad($a['lat'])) * cos(deg2rad($b['lat'])) * sin($dLon / 2) ** 2;

        return (int) round(2 * 6371 * asin(min(1, sqrt($h))));
    }
}
