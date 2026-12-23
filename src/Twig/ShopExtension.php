<?php

namespace App\Twig;

use App\Catalog\Catalog;
use Twig\Attribute\AsTwigFilter;
use Twig\Attribute\AsTwigFunction;

final class ShopExtension
{
    public function __construct(private readonly Catalog $catalog)
    {
    }

    /** Formats an amount in cents, e.g. 149000 → "€1,490". */
    #[AsTwigFilter('money')]
    public function money(int $cents): string
    {
        return '€'.number_format($cents / 100, 0 === $cents % 100 ? 0 : 2);
    }

    /** @return array<string, string> */
    #[AsTwigFunction('finish')]
    public function finish(string $key): array
    {
        return $this->catalog->finishes()[$key];
    }

    /** @return array<string, mixed> */
    #[AsTwigFunction('catalog')]
    public function catalog(): array
    {
        return ['destinations' => $this->catalog->destinations()] + $this->catalog->all();
    }
}
