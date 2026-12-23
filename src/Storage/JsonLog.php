<?php

namespace App\Storage;

use Symfony\Component\DependencyInjection\Attribute\Autowire;

/** Appends records to newline-delimited JSON files under var/storage. */
class JsonLog
{
    public function __construct(
        #[Autowire('%kernel.project_dir%/var/storage/%kernel.environment%')]
        private readonly string $directory,
    ) {
    }

    /** @param array<string, mixed> $record */
    public function append(string $name, array $record): void
    {
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0o770, true) && !is_dir($this->directory)) {
            throw new \RuntimeException('Storage directory is not writable.');
        }

        $line = json_encode($record, \JSON_THROW_ON_ERROR | \JSON_UNESCAPED_UNICODE)."\n";

        if (false === file_put_contents($this->directory.'/'.$name.'.jsonl', $line, \FILE_APPEND | \LOCK_EX)) {
            throw new \RuntimeException('Record could not be stored.');
        }
    }
}
